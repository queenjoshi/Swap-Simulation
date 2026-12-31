// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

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
