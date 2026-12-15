import mongoose from "mongoose";

const connectDB = async () => {
    mongoose.connection.on('connected', () => {
        console.log("DB Connected");
    });

    mongoose.connection.on('error', (err) => {
        console.error("MongoDB connection error:", err.message);
    });

    await mongoose.connect(`${process.env.MONGODB_URI}/e-commerce`, {
        maxPoolSize: 25,
        minPoolSize: 5,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
        connectTimeoutMS: 10000,
        maxIdleTimeMS: 60000
    });
};

export default connectDB;