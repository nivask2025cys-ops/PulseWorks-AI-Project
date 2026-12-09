require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../model/user");

async function makeAdmin() {
  try {
    const email = process.argv[2]?.trim().toLowerCase();

    if (!email) {
      throw new Error("Please provide the registered user's email.");
    }

    await mongoose.connect(process.env.MONGODB_URI);

    const user = await User.findOneAndUpdate(
      { email },
      { $set: { role: "admin" } },
      { new: true, runValidators: true }
    );

    if (!user) {
      throw new Error("User not found. Register the account first.");
    }

    console.log(`Admin role assigned to ${user.email}`);
  } catch (error) {
    console.error("Admin promotion failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

makeAdmin();