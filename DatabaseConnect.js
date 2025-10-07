
const {Pool} = require('pg'); //database connection

const pool = new Pool({
    user : 'postgres',
    host : 'localhost',
    database : 'MyDatabase',
    password : 'Gates03#',
    port : 5432
});
pool.connect();
console.log("Database connected ...");


module.exports= pool;