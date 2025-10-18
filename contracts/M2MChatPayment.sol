// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title MessageAccess
 * @notice Sistema "paga una vez, mensajea para siempre"
 * @dev Ultra minimalista - 95% receptor, 5% plataforma
 */

interface IERC20 {
    function transferFrom(address sender, address recipient, uint256 amount) external returns (bool);
    function transfer(address recipient, uint256 amount) external returns (bool);
}

contract MessageAccess {

    // BUSD BNB Testnet - UPDATED ADDRESS
    address public constant TOKEN_ADDRESS = 0xeD24FC36d5Ee211Ea25A80239Fb8C4Cfd80f12Ee;
    uint256 public constant PLATFORM_FEE = 5; // 5%

    address public owner;
    address public feeCollector;
    bool public paused;
    bool private locked;

    mapping(address => mapping(address => bool)) public hasPermanentAccess;
    mapping(address => uint256) public accessPrice;

    event AccessPriceSet(address indexed user, uint256 price);
    event AccessGranted(address indexed payer, address indexed receiver, uint256 amount);
    event FeeCollectorUpdated(address indexed newCollector);
    event Paused();
    event Unpaused();

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier whenNotPaused() {
        require(!paused, "Contract paused");
        _;
    }

    modifier nonReentrant() {
        require(!locked, "Reentrancy");
        locked = true;
        _;
        locked = false;
    }

    constructor(address _feeCollector) {
        require(_feeCollector != address(0), "Invalid collector");
        owner = msg.sender;
        feeCollector = _feeCollector;
    }

    function setAccessPrice(uint256 price) external whenNotPaused {
        accessPrice[msg.sender] = price;
        emit AccessPriceSet(msg.sender, price);
    }

    function payForPermanentAccess(address receiver) external nonReentrant whenNotPaused {
        require(receiver != address(0), "Invalid receiver");
        require(receiver != msg.sender, "Cannot pay yourself");
        require(!hasPermanentAccess[msg.sender][receiver], "Already have access");

        uint256 price = accessPrice[receiver];
        require(price > 0, "Price not set");

        hasPermanentAccess[msg.sender][receiver] = true;

        uint256 platformFee = (price * PLATFORM_FEE) / 100;
        uint256 receiverAmount = price - platformFee;

        IERC20 token = IERC20(TOKEN_ADDRESS);

        // Single transferFrom from payer to contract
        require(token.transferFrom(msg.sender, address(this), price), "Transfer to contract failed");

        // Contract redistributes: 95% to receiver, 5% to platform
        require(token.transfer(receiver, receiverAmount), "Transfer to receiver failed");
        require(token.transfer(feeCollector, platformFee), "Transfer fee failed");

        emit AccessGranted(msg.sender, receiver, price);
    }

    function canMessage(address sender, address receiver) external view returns (bool) {
        return hasPermanentAccess[sender][receiver];
    }

    function setFeeCollector(address newCollector) external onlyOwner {
        require(newCollector != address(0), "Invalid collector");
        feeCollector = newCollector;
        emit FeeCollectorUpdated(newCollector);
    }

    function pause() external onlyOwner {
        require(!paused, "Already paused");
        paused = true;
        emit Paused();
    }

    function unpause() external onlyOwner {
        require(paused, "Not paused");
        paused = false;
        emit Unpaused();
    }
}
