import mongoose from 'mongoose';

// Connects to MongoDB. If MONGO_URI is not set, spins up a throw-away
// in-memory MongoDB so the app works on any laptop with zero setup.
const connectDB = async (dbName) => {
  let uri = process.env.MONGO_URI;
  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const mem = await MongoMemoryServer.create();
    uri = mem.getUri();
    console.log('⚠️  No MONGO_URI set — using a temporary in-memory MongoDB (data resets on restart)');
  }
  try {
    await mongoose.connect(uri, { dbName });
    console.log(`MongoDB connected → database "${dbName}"`);
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    process.exit(1);
  }
};

export default connectDB;
