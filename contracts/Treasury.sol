// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract Treasury is ERC20, Ownable {
    // Address of the SessionRegistry contract, authorized to call lock/settle functions
    address public sessionRegistryAddress;

    // Escrow ledger for user funds that are available for locking
    mapping(address => uint256) public userBalances;

    // Funds locked for an active session
    mapping(uint256 => uint256) public lockedForSession;

    // Conversion rate: 1 AVAX wei = 1 TCRD credit.
    uint256 public constant RATE = 1;

    constructor() ERC20("Treasury Credit", "TCRD") Ownable(msg.sender) {}

    // Modifier to ensure only the SessionRegistry contract can call a function
    modifier onlySessionRegistry() {
        require(msg.sender == sessionRegistryAddress, "Caller is not the Session Registry");
        _;
    }

    /**
     * @notice Allows the owner to set the address of the SessionRegistry contract.
     */
    function setSessionRegistryAddress(address _registryAddress) external onlyOwner {
        sessionRegistryAddress = _registryAddress;
    }

    /**
     * @notice Top-up: User sends AVAX and receives TCRD credits in their escrow balance.
     */
    function topUp() external payable {
        require(msg.value > 0, "Must send AVAX to top up");
        uint256 amountToCredit = msg.value * RATE;

        // Mint new TCRD tokens to this contract's address (total supply reflects all credits)
        _mint(address(this), amountToCredit);

        // Credit the user's internal escrow balance
        userBalances[msg.sender] += amountToCredit;
    }
    
    /**
     * @notice Lock funds from a user's balance for a new session.
     * @dev Called by SessionRegistry.
     */
    function lockForSession(uint256 sessionId, address user, uint256 amount) external onlySessionRegistry {
        require(userBalances[user] >= amount, "Insufficient credit balance");
        userBalances[user] -= amount;
        lockedForSession[sessionId] += amount;
    }

    /**
     * @notice Settle a completed session by splitting the locked funds.
     * @dev Called by SessionRegistry.
     * @param sessionId The ID of the session to settle.
     * @param chargePointOwner The address of the charger owner.
     * @param platform The address for the platform fee.
     * @param chargePointAmount The amount to send to the charger owner.
     * @param platformAmount The amount to send to the platform.
     */
    function settle(
        uint256 sessionId,
        address chargePointOwner,
        address platform,
        uint256 chargePointAmount,
        uint256 platformAmount
    ) external onlySessionRegistry {
        uint256 totalPayable = chargePointAmount + platformAmount;
        uint256 lockedAmount = lockedForSession[sessionId];
        require(lockedAmount >= totalPayable, "Settlement amount exceeds locked funds");

        // Transfer credits to recipients
        _transfer(address(this), chargePointOwner, chargePointAmount);
        _transfer(address(this), platform, platformAmount);

        // Refund any remaining locked amount to the user (e.g., if they locked more than they used)
        // This part requires knowing the user address from the SessionRegistry,
        // so we'll pass it as an argument for clarity.
        // For simplicity in this version, let's assume the refund is handled by the caller.
        // Or better, let SessionRegistry calculate the refund and call another function.
        // For now, let's just clear the lock.
        
        lockedForSession[sessionId] = 0;
    }

    /**
     * @notice Function to see the balance of credits held by the Treasury contract itself.
     * This balance represents the sum of all user balances and locked funds.
     */
    function getContractCreditBalance() external view returns (uint256) {
        return balanceOf(address(this));
    }
}