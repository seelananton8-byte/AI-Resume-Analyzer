const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must be at least 2 characters"],
      maxlength: [60, "Name must be at most 60 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Please enter a valid email"],
    },
    // Not required for accounts created with Google sign-in
    password: {
      type: String,
      required: [
        function () {
          return !this.googleId;
        },
        "Password is required",
      ],
      minlength: [8, "Password must be at least 8 characters"],
      select: false,
    },
    // Google account id ("sub"). Only set for Google sign-in accounts.
    googleId: {
      type: String,
      unique: true,
      sparse: true,
    },
    // True once the account has a password. Missing on older accounts (see usesPassword)
    passwordSet: {
      type: Boolean,
    },
    // Access tokens issued before this moment are rejected (see authMiddleware)
    passwordChangedAt: {
      type: Date,
    },
    // Password reset: only the SHA-256 hash of the emailed token is stored
    resetTokenHash: {
      type: String,
      select: false,
      index: true,
      sparse: true,
    },
    resetTokenExpires: {
      type: Date,
      select: false,
    },
  },
  { timestamps: true }
);

// Hash password before saving
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 12);
  this.passwordSet = true;
  this.passwordChangedAt = new Date();
});

userSchema.methods.comparePassword = function (candidatePassword) {
  // Google-only accounts have no password
  if (!this.password) return false;
  return bcrypt.compare(candidatePassword, this.password);
};

// Does this account have a password? Accounts created before the passwordSet
// field existed are password accounts unless they signed up with Google.
userSchema.methods.usesPassword = function () {
  return this.passwordSet !== undefined ? this.passwordSet : !this.googleId;
};

module.exports = mongoose.model("User", userSchema);