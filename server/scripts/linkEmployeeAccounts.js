require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../model/user");
const Employee = require("../model/employee");

async function linkEmployeeAccounts() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const users = await User.find().select("+passwordHash");

    let linked = 0;

    for (const user of users) {
      const employee = await Employee.findOne({
        email: user.email.toLowerCase(),
      });

      if (!employee) {
        console.log(`No employee record found for ${user.email}`);
        continue;
      }

      if (employee.userId && employee.userId.toString() !== user._id.toString()) {
        console.log(`Record already linked to another account: ${user.email}`);
        continue;
      }

      employee.userId = user._id;
      await employee.save();

      console.log(`Linked account: ${user.email}`);
      linked++;
    }

    console.log(`Finished. Linked ${linked} employee account(s).`);
  } catch (error) {
    console.error("Linking failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

linkEmployeeAccounts();