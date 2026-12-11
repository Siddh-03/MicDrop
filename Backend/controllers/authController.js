const User = require("../models/user");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const MIN_PASSWORD_LENGTH = 6;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The frontend and the API are served from different origins, so the auth
// cookie has to be SameSite=None + Secure. The same attributes must be used
// when clearing it, otherwise browsers ignore the logout.
const cookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "none",
};

const signToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: "1d" });

const setAuthCookie = (res, token) =>
  res.cookie("token", token, { ...cookieOptions, maxAge: ONE_DAY_MS });

// Never send the password hash back to the client.
const toPublicUser = (user) => ({
  _id: user._id,
  username: user.username,
  email: user.email,
  createdAt: user.createdAt,
});

const asTrimmedString = (value) =>
  typeof value === "string" ? value.trim() : "";

// @desc    Register a new user
// @route   POST /api/auth/signup
exports.signup = async (req, res) => {
  try {
    const username = asTrimmedString(req.body?.username).toLowerCase();
    const email = asTrimmedString(req.body?.email).toLowerCase();
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";

    if (!username || !email || !password) {
      return res
        .status(400)
        .json({ message: "Username, email, and password are required." });
    }
    if (!EMAIL_PATTERN.test(email)) {
      return res
        .status(400)
        .json({ message: "Please enter a valid email address." });
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({
        message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
      });
    }

    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      return res
        .status(409)
        .json({ message: "Username or email already exists." });
    }
    const newUser = new User({ username, email, password });
    await newUser.save();

    setAuthCookie(res, signToken(newUser._id));
    res.status(201).json({
      message: "User created successfully!",
      user: toPublicUser(newUser),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res
        .status(409)
        .json({ message: "Username or email already exists." });
    }
    console.error("Signup failed:", error);
    res.status(500).json({ message: "Server error during signup." });
  }
};

// @desc    Authenticate user & get token
// @route   POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const email = asTrimmedString(req.body?.email).toLowerCase();
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required." });
    }
    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ message: "Invalid credentials." });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch)
      return res.status(401).json({ message: "Invalid credentials." });

    setAuthCookie(res, signToken(user._id));
    res
      .status(200)
      .json({ message: "Login successful!", user: toPublicUser(user) });
  } catch (error) {
    console.error("Login failed:", error);
    res.status(500).json({ message: "Server error during login." });
  }
};

// @desc    Log user out
// @route   POST /api/auth/logout
exports.logout = (req, res) => {
  res.clearCookie("token", cookieOptions);
  res.status(200).json({ message: "Logout successful." });
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    if (!user) return res.status(404).json({ message: "User not found." });
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: "Server error." });
  }
};
