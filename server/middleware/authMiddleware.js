const jwt = require("jsonwebtoken");

const authMiddleware = (req, res, next) => {
    if (!process.env.JWT_SECRET) {
        console.error("JWT_SECRET is not configured");
        return res.status(500).json({
            message: "Authentication is not configured"
        });
    }

    try {
        const authHeader =
            req.headers.authorization;

        if (!authHeader) {
            return res.status(401).json({
                message: "No authorization token provided"
            });
        }

        const match = /^Bearer ([^\s]+)$/.exec(authHeader);
        if (!match) {
            return res.status(401).json({
                message: "Invalid authorization format"
            });
        }

        req.user = jwt.verify(match[1], process.env.JWT_SECRET);
        next();
    } catch (error) {
        console.warn("Authentication rejected");
        return res.status(401).json({
            message: "Invalid or expired token"
        });
    }
};

module.exports = authMiddleware;