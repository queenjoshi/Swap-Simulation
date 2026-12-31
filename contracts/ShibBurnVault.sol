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
