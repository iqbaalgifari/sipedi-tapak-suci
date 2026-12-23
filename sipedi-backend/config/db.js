import { configDotenv } from "dotenv";
import { Sequelize } from "sequelize";
configDotenv();

const db = new Sequelize({
    database: process.env.DB_NAME,
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    dialect: "mysql",
    timezone: "+07:00",
});

export default db;
