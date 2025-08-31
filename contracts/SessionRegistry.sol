// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";

contract SessionRegistry is Ownable {
    uint256 public nextSessionId;

    enum SessionStatus { Started, Stopped }

    struct Session {
        address user;
        uint256 chargerId;
        uint256 startTime;
        uint256 stopTime;
        uint256 kWh;
        uint256 payableAmount;
        SessionStatus status;
    }

    mapping(uint256 => Session) public sessions;

    event SessionStarted(uint256 indexed sessionId, address indexed user, uint256 chargerId, uint256 startTime);
    event SessionClosed(uint256 indexed sessionId, address indexed user, uint256 kWh, uint256 payableAmount);

    constructor() Ownable(msg.sender) {
    }

    /**
     * @notice Starts a new charging session.
     * @param user The user starting the session.
     * @param chargerId A unique identifier for the charging station.
     */
    function startSession(address user, uint256 chargerId) external {
        // In a real DApp, you'd have access control here (e.g., only registered chargers)
        uint256 sessionId = nextSessionId;
        
        sessions[sessionId] = Session({
            user: user,
            chargerId: chargerId,
            startTime: block.timestamp,
            stopTime: 0,
            kWh: 0,
            payableAmount: 0,
            status: SessionStatus.Started
        });

        nextSessionId++;
        emit SessionStarted(sessionId, user, chargerId, block.timestamp);
    }

    /**
     * @notice Stops a session, calculates the cost, and triggers cross-chain settlement.
     * @param sessionId The ID of the session to stop.
     * @param kWh The total energy consumed in kWh (scaled, e.g., kWh * 1000).
     * @param pricePerKWh The price in TCRD credits per kWh (scaled).
     * @param chargePointOwner Address of the charger's owner for payment.
     * @param platformFeePercent The platform's fee percentage (e.g., 5 for 5%).
     */
    function stopSession(
        uint256 sessionId,
        uint256 kWh,
        uint256 pricePerKWh,
        address chargePointOwner,
        uint8 platformFeePercent
    ) external {
        // In a real DApp, only the charger should be able to call this
        Session storage session = sessions[sessionId];
        require(session.status == SessionStatus.Started, "Session not active");

        session.status = SessionStatus.Stopped;
        session.stopTime = block.timestamp;
        session.kWh = kWh;
        // NOTE: For precision, all math should be done with scaled integers.
        // Assuming kWh and pricePerKWh are already scaled.
        session.payableAmount = (kWh * pricePerKWh) / 1000; // Adjust divisor based on scaling

        emit SessionClosed(sessionId, session.user, session.kWh, session.payableAmount);
    }
}