const envConstants = {
    PORT: 5000,
    NODE_ENV: 'development',
    MONGO_URI: 'mongodb://localhost:27017/discord-manager',
    CORS_ORIGIN: 'http://localhost:5173',
    FFMPEG_PATH: 'ffmpeg',
} as const;

export default envConstants;
