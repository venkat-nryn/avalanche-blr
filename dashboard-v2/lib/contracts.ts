// Smart Contract ABIs - Updated to match deployed contracts
export const SESSION_REGISTRY_ABI = [
  "function startSession(address user, uint256 chargerId) external",
  "function stopSession(uint256 sessionId, uint256 kWh, uint256 pricePerKWh, address chargePointOwner, uint8 platformFeePercent) external",
  "function nextSessionId() external view returns (uint256)",
  "function sessions(uint256) external view returns (address user, uint256 chargerId, uint256 startTime, uint256 stopTime, uint256 kWh, uint256 payableAmount, uint8 status)",
  "event SessionStarted(uint256 indexed sessionId, address indexed user, uint256 chargerId, uint256 startTime)",
  "event SessionClosed(uint256 indexed sessionId, address indexed user, uint256 kWh, uint256 payableAmount)"
]

export const TREASURY_ABI = [
  "function lockForSession(uint256 sessionId, address user, uint256 amount) external",
  "function settle(uint256 sessionId, address chargePointOwner, address platform, uint256 chargePointAmount, uint256 platformAmount) external",
  "function userBalances(address) external view returns (uint256)",
  "function topUp() external payable",
  "function setSessionRegistryAddress(address _registryAddress) external",
  "event FundsLocked(uint256 indexed sessionId, address indexed user, uint256 amount)",
  "event PaymentSettled(uint256 indexed sessionId, uint256 totalAmount, uint256 operatorAmount, uint256 ownerAmount, uint256 platformAmount)"
]
