// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
}

/// @title ShibBurnVault
/// @notice Stand-alone, ownerless collector for House fees paid in SHIB.
/// @dev Locked design (King Joshi, 2026-12-30):
///      - House runs an API swap; tokens trade on their respective chains.
///      - This contract rides on top for SHIB trades only. It collects the
///        House fee directly in SHIB, so nobody pays to swap fees into SHIB.
///      - The collected SHIB is inaccessible to everyone, including House.
///        There is no owner, no withdraw, no pause, and no upgrade path.
///      - The only exit is a burn to the dead address.
///      - Burns are triggered by fee deposits themselves when the threshold
///        or the burn interval is reached, so no person has to push a button.
///      - The vault runs for 180 days from deployment. After that, deposits
///        stop. The community can vote to continue with a fresh deployment
///        of the same code, or vote to change the setup. The old rules can
///        never be changed in secret because this contract is immutable.
///
///      Integration note for Queen: the swap front end / fee route must send
///      the SHIB fee into depositFee() as part of the SHIB trade flow. This
///      vault does not intercept an API swap by itself, and it never takes
///      custody of the trader's swap funds. It only receives the House fee.
contract ShibBurnVault {
    IERC20 public immutable shib;
    uint256 public immutable burnThreshold;
    uint256 public immutable burnInterval;
    uint256 public immutable startTime;
    uint256 public immutable endTime;

    address public constant DEAD = 0x000000000000000000000000000000000000dEaD;
    uint256 public constant RUN_TIME = 180 days;

    uint256 public totalCollected;
    uint256 public totalBurned;
    uint256 public lastBurnTime;
    bool public finalized;

    uint256 private _lock = 1;

    event FeeCollected(address indexed source, address indexed trader, bytes32 tradeRef, uint256 amount, uint256 vaultBalance);
    event Burned(uint256 amount, uint256 totalBurned, uint256 timestamp);
    event Finalized(uint256 amountBurned, uint256 timestamp);

    error ZeroAddress();
    error ZeroAmount();
    error ZeroThreshold();
    error VaultEnded();
    error AlreadyFinalized();
    error TransferFailed();
    error Reentrant();

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrant();
        _lock = 2;
        _;
        _lock = 1;
    }

    /// @param shibToken The real SHIB ERC-20 contract on its home chain.
    /// @param threshold_ Burn when pending deposits reach this amount.
    ///                   Use 0 to burn on the time interval only. A threshold
    ///                   of 1 wei burns on every deposit.
    /// @param burnInterval_ Check time since last burn on each deposit.
    ///                      Example: 7 days. Use 0 to burn by threshold only,
    ///                      but then a final remainder can wait for finalize().
    constructor(address shibToken, uint256 threshold_, uint256 burnInterval_) {
        if (shibToken == address(0)) revert ZeroAddress();
        if (threshold_ == 0 && burnInterval_ == 0) revert ZeroThreshold();
        shib = IERC20(shibToken);
        burnThreshold = threshold_;
        burnInterval = burnInterval_;
        startTime = block.timestamp;
        endTime = block.timestamp + RUN_TIME;
        lastBurnTime = block.timestamp;
    }

    /// @notice Deposit a House fee paid in SHIB.
    /// @param amount SHIB fee amount. The caller must approve this contract.
    /// @param trader The trader whose trade produced the fee, for the public
    ///               record only. Use address(0) if the route cannot name one.
    /// @param tradeRef Optional reference tying the fee to the trade.
    function depositFee(uint256 amount, address trader, bytes32 tradeRef) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        if (block.timestamp >= endTime) revert VaultEnded();

        uint256 before = shib.balanceOf(address(this));
        if (!shib.transferFrom(msg.sender, address(this), amount)) revert TransferFailed();
        uint256 received = shib.balanceOf(address(this)) - before;
        if (received == 0) revert TransferFailed();

        totalCollected += received;
        emit FeeCollected(msg.sender, trader, tradeRef, received, shib.balanceOf(address(this)));

        _maybeBurn();
    }

    /// @notice After the 180 days end, anyone can burn whatever remainder is
    ///         waiting. This can only burn. It can never pay a person.
    function finalize() external nonReentrant {
        if (block.timestamp < endTime) revert VaultEnded();
        if (finalized) revert AlreadyFinalized();
        finalized = true;
        uint256 amount = _burnAll();
        emit Finalized(amount, block.timestamp);
    }

    function isActive() external view returns (bool) {
        return block.timestamp < endTime && !finalized;
    }

    function vaultBalance() external view returns (uint256) {
        return shib.balanceOf(address(this));
    }

    /// @notice Direct SHIB transfers are not deposits and cannot be recovered.
    function pendingBurn() public view returns (uint256) {
        return totalCollected - totalBurned;
    }

    function _maybeBurn() internal {
        uint256 balance = pendingBurn();
        if (balance == 0) return;

        bool thresholdHit = burnThreshold != 0 && balance >= burnThreshold;
        bool intervalHit = burnInterval != 0 && block.timestamp - lastBurnTime >= burnInterval;

        if (thresholdHit || intervalHit) {
            _burnAll();
        }
    }

    function _burnAll() internal returns (uint256 amount) {
        amount = pendingBurn();
        lastBurnTime = block.timestamp;
        if (amount == 0) return 0;
        totalBurned += amount;
        if (!shib.transfer(DEAD, amount)) revert TransferFailed();
        emit Burned(amount, totalBurned, block.timestamp);
    }
}


interface IToken {
    function balanceOf(address) external view returns (uint256);
    function transfer(address, uint256) external returns (bool);
    function transferFrom(address, address, uint256) external returns (bool);
    function approve(address, uint256) external returns (bool);
}

interface IBurnVault {
    function shib() external view returns (address);
    function isActive() external view returns (bool);
    function depositFee(uint256, address, bytes32) external;
}

interface IRegistry {
    function ownerOf(uint256) external view returns (address);
}

interface IHolder {
    function exec(address operator, address token, uint256 amount, address target, bytes calldata payload)
        external payable returns (bytes memory);
}

contract ShibSwapRouter {
    IRegistry private constant REGISTRY = IRegistry(0x00000000000004533Fe15556B1E086BB1A72cEae);
    address private constant ETH = 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE;
    address public constant SHIB = 0x95aD61b0a150d79219dCF64E1E6Cc01f0B64C4cE;
    address public constant HOLDER = 0x0000000000001fF3684f28c67538d4D072C22734;
    IBurnVault public immutable vault;
    bool private busy;

    event Swap(address indexed trader, address indexed sell, address indexed buy,
        uint256 input, uint256 netOutput, uint256 shibFee, bytes32 tradeRef);

    constructor(IBurnVault v) {
        require(block.chainid == 1 && HOLDER.code.length > 0, "Ethereum only");
        require(v.shib() == SHIB && v.isActive(), "Check vault");
        vault = v;
    }

    receive() external payable { require(busy, "No direct ETH"); }

    function executeRoute(address sell, address buy, uint256 input, bytes calldata data) private {
        require(bytes4(data) == IHolder.exec.selector, "Expected exec");
        (address operator, address token, uint256 amount, address target, bytes memory payload) =
            abi.decode(data[4:], (address,address,uint256,address,bytes));
        require(target == REGISTRY.ownerOf(2) && target.code.length != 0 && operator == target, "Settler");
        if (sell != address(0)) {
            require(token == sell && amount == input, "Route input");
        } else {
            token = ETH;
            amount = 0;
        }
        require(payload.length >= 100 &&
            bytes4(payload) == bytes4(keccak256("execute((address,address,uint256),bytes[],bytes32)")), "Expected execute");
        address recipient;
        address output;
        assembly ("memory-safe") {
            recipient := mload(add(payload, 36))
            output := mload(add(payload, 68))
        }
        require(recipient == address(this) && output == (buy == address(0) ? ETH : buy), "Route output");
        IHolder(HOLDER).exec{value: msg.value}(target, token, amount, target, payload);
    }

    function fee(uint256 shibAmount) public pure returns (uint256) {
        return shibAmount == 0 ? 0 : (shibAmount - 1) / 100 + 1;
    }

    function supported(address t) public pure returns (bool) {
        return t == address(0) || t == SHIB
            || t == 0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2 // WETH
            || t == 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 // USDC
            || t == 0x9813037ee2218799597d83D4a5B6F3b6778218d9; // BONE
    }

    function balance(address t) private view returns (uint256) {
        return t == address(0) ? address(this).balance
            : IToken(t).balanceOf(address(this));
    }

    function deposit(uint256 amount, bytes32 ref) private {
        IToken token = IToken(SHIB);
        uint256 beforeFee = balance(SHIB);
        require(token.approve(address(vault), amount), "Vault approval");
        vault.depositFee(amount, msg.sender, ref);
        require(token.approve(address(vault), 0), "Vault reset");
        require(balance(SHIB) == beforeFee - amount, "Fee mismatch");
    }

    // ETH = address(0). Minimum output is AFTER all fees.
    // Quote with this contract as both taker and recipient.
    function swap(address sell, address buy, uint256 amount,
        uint256 minNet, uint256 deadline, bytes calldata data)
        external payable returns (uint256 net)
    {
        require(!busy, "Busy");
        busy = true;
        require(vault.isActive() && block.timestamp <= deadline, "Expired");
        require(supported(sell) && supported(buy) && sell != buy
            && (sell == SHIB || buy == SHIB), "Pair");
        require(amount > 0 && minNet > 0 && data.length >= 4, "Invalid order");
        require(msg.value == (sell == address(0) ? amount : 0), "ETH amount");

        uint256 start = balance(sell) - msg.value;
        uint256 prior = balance(buy);
        if (sell != address(0)) {
            require(IToken(sell).transferFrom(msg.sender, address(this), amount), "Input");
            require(balance(sell) == start + amount, "Input mismatch");
        }

        bytes32 ref = keccak256(abi.encode(msg.sender, keccak256(data)));
        uint256 cost = sell == SHIB ? fee(amount) : 0;
        require(amount > cost, "Dust");
        if (cost > 0) deposit(cost, ref);

        if (sell != address(0))
            require(IToken(sell).approve(HOLDER, amount - cost), "Approval");
        executeRoute(sell, buy, amount - cost, data);
        if (sell != address(0))
            require(IToken(sell).approve(HOLDER, 0), "Reset");
        require(balance(sell) == start, "Partial fill");

        net = balance(buy) - prior;
        if (buy == SHIB) {
            cost = fee(net);
            net -= cost;
            require(net >= minNet, "Minimum");
            deposit(cost, ref);
        }
        require(net >= minNet, "Minimum");
        if (buy == address(0)) {
            (bool paid,) = msg.sender.call{value: net}("");
            require(paid, "ETH payout");
        } else {
            require(IToken(buy).transfer(msg.sender, net), "Payout");
        }
        emit Swap(msg.sender, sell, buy, amount, net, cost, ref);
        busy = false;
    }
}
