const bcrypt = require('bcrypt');
const cors = require('cors');
const express = require('express');
const  multer = require('multer');
const pool = require('./DatabaseConnect'); //database connection



 const app = express();
 app.use(cors({
  
  origin : '*',
  methods : ['GET','POST','PUT', 'DELETE', 'PATCH'],
  allowedHeaders : ['Content-Type']
})); 


 app.use(express.json());

 app.use(express.urlencoded({ extended: true }));

 const storage = multer.memoryStorage();
const Upload = multer({storage});

 /* ---------------------------Exhibition data ----------------------------------------*/

 //Merging
 //Add Exhibition
//assigning artworks to exhibition
app.post('/PepsArts/Exhibitions/Add/:exhibition_id',async (req,res)=>{


    const exhibition_id = parseInt(req.params.exhibition_id, 10);
    if (isNaN(exhibition_id)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid exhibition ID'
        });
    }

    const { artworkIds } = req.body;

    //Validate artworkIds array
    if (!Array.isArray(artworkIds) || artworkIds.length === 0) {
        return res.status(400).json({
            success: false,
            message: 'artworkIds must be a non-empty array'
        });
    }

    try {
        for(var rawId of artworkIds){
            // Parse and validate each artwork ID
            const artId = parseInt(rawId, 10);
            if (isNaN(artId)) {
                console.warn(`Skipping invalid artwork ID: ${rawId}`);
                continue; // Skip invalid entries
            }

            // Insert valid artwork ID into the junction table
            await pool.query(
                'INSERT INTO exhibitionartpiece(exhibition_id, artpiece_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
                [exhibition_id, artId]
            );
        }

        res.status(200).json({ success: true, message: 'Artpieces assigned successfully' });
    } catch (error) {
        console.error("Database / server error", error);
        res.status(500).json({ success: false, message: 'Server error for assigning artpieces' });
    }
    
    });


    //getting all exhibitions with assigned artpieces
    app.get('/PepsArts/ExhibitionsWithArtPieces', async (req, res) => {
    try {
        const query = `
            SELECT 
                e.id AS exhibition_id,
                e.name,
                e.startdate,
                e.enddate,
                e.description,
                e.status,
                a.id AS artpiece_id,
                a.title,
                a.description AS art_description,
                a.estimatedvalue
            FROM Exhibition e
            LEFT JOIN artpieces a ON e.id = a.exhibition_id
            ORDER BY e.id;
        `;

        const result = await pool.query(query);

        // Group artpieces under their exhibitions
        const exhibitions = {};

        result.rows.forEach(row => {
            const id = row.exhibition_id;

            if (!exhibitions[id]) {
                exhibitions[id] = {
                    id: id,
                    name: row.name,
                    startDate: row.startdate,
                    endDate: row.enddate,
                    description: row.description,
                    status: row.status,
                    artworks: []
                };
            }

            if (row.artpiece_id) {
                exhibitions[id].artworks.push({
                    id: row.artpiece_id,
                    title: row.title,
                    description: row.art_description,
                    estimatedValue: row.estimatedvalue
                });
            }
        });

        res.status(200).json(Object.values(exhibitions));
    } catch (error) {
        console.error("Error:", error.message);
        res.status(500).send("Failed to fetch exhibitions.");
    }
});

    //create Exhibition

    app.post('/PepsArts/Exhibitions/Create', async (req, res) => {


       const { Name, Description,Start_Date, End_Date, Status, User_Id } = req.body;

    try {
      console.log("incoming exhibition data", req.body);
        const result = await pool.query(
            `INSERT INTO Exhibition (name, description,start_date, end_date, status, user_id)
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
            [Name, Description,Start_Date, End_Date, Status, User_Id]
        );

        const exhibitionId = result.rows[0].id;
        res.status(200).json({ success: true, exhibitionId });
    } catch (error) {
        console.error("Error creating exhibition:", error);
        res.status(500).json({ success: false });
    }
        /**const { Name, Description, StartDate, EndDate, Status, User_Id } = req.body;
      
        try {
          const result = await pool.query(
            `INSERT INTO Exhibition (name, description, startDate, endDate, status, user_Id)
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
            [Name, Description, StartDate, EndDate, Status, User_Id]
          );
      
          const exhibitionId = result.rows[0].id;
          res.status(200).json({ success: true, exhibitionId });
        } catch (error) {
          console.error("Error creating exhibition:", error);
          res.status(500).json({ success: false });
        }*/
      });
      
 //get exhibitions
 app.get('/PepsArts/Exhibitions', async (req,res) =>{

    try{
        const result = await pool.query('Select * From Exhibition');
        res.status(200).send(result.rows); // sending all the rows from table

    }catch(error)
    {
        res.status(500).send("error getting Exhibitions"); // sending all the rows from table
        console.error("error with server!");
    }
 });

//get a single exhibition

app.get('/PepsArts/Exhibitions/:id', async (req, res) => {
  const exhibitionId = req.params.id;

  if (isNaN(exhibitionId)) {
  return res.status(400).json({ success: false, message: 'Invalid exhibition ID' });
}
  try {
    const result = await pool.query('SELECT * FROM Exhibition WHERE id = $1', [exhibitionId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Exhibition not found' });
    }

    res.status(200).json({ success: true, exhibition: result.rows[0] });
  } catch (error) {
    console.error('Error fetching exhibition:', error.message);
    res.status(500).json({ success: false, message: 'Server error while retrieving exhibition' });
  }
});

//get artpieces assigned to exhibition 
app.get('/PepsArts/Exhibitions/:id/ArtPieces', async (req, res) => {
    const exhibitionId = parseInt(req.params.id, 10);
    if (isNaN(exhibitionId)) {
        return res.status(400).json({ success: false, message: 'Invalid exhibition ID' });
    }

    try {
        const result = await pool.query(
            `SELECT ap.* FROM ArtPiece ap
             JOIN ExhibitionArtpiece eap ON ap.id = eap.artpiece_id
             WHERE eap.exhibition_id = $1`,
            [exhibitionId]
        );

        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error fetching artworks:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

 //edit exhibition
 app.put('/PepsArts/Exhibitions/:id', async (req,res)=>{
    const Id = req.params.id;
    const {Name,Status,Start_Date,End_Date,Description,User_Id}= req.body;
try{
    const result = await pool.query('UPDATE Exhibition SET name=$1, status=$2, description=$3, start_date=$4, end_date=$5, user_Id =$5 where id=$6',[Name,Status,Start_Date,End_Date,Description,User_Id,Id]);

}catch(Error)
{
    res.status(500).send("error adding Exhibition"); // sending all the rows from table
    console.error("error with server!");
}

 }); 

 //delete a Exhibition
 app.delete('/PepsArts/Exhibitions/:id', async (req, res) => {
    const resourceId = req.params.id;
  
    try {
      const result = await pool.query('DELETE FROM Exhibition WHERE id = $1', [resourceId]);
  
      if (result.rowCount === 0) {
        return res.status(404).json({ success : false, message: 'Exhibition not found' });
      }
  
      res.status(200).json({ success : true , message: 'Exhibition deleted successfully' });
    } catch (err) {
      console.error('Error deleting resource:', err);
      res.status(500).json({ success : false , message: 'Server error' });
    }
  });


  //Add Registration for Exhibition

app.post('/PepsArts/Exhibitions/Register/:id', async (req,res)=>{
    const Exhibition_Id = parseInt(req.params.id,10);
 const {user_id,registration_date,number_of_attendees}= req.body;

 try{
   console.log("incoming  data", req.body);

   console.log("user_id:", user_id);
console.log("registration_date:", registration_date);
console.log("number_of_attendees:", number_of_attendees);


   var resEx = await pool.query("Select * From Exhibition WHERE  id = $1 AND  status IN ('Active' ,'Completed' ) ", [Exhibition_Id]);

   
        if(resEx.rowCount > 0)
        {
   return res.status(404).send({ success : false, message : "Cannot register for Exhibition as it is Completed or currently Active, Please try other Exhibitions!"});
        }

    var result = await pool.query('Select * From Exhibition_Registration where user_id =$1 And exhibition_id = $2',[user_id,Exhibition_Id]);
     if(result.rowCount > 0)
     {
res.status(400).send("User Already registered!");
     }
var reg = await pool.query('Insert INTO Exhibition_Registration (exhibition_id, user_id, registration_date, number_of_attendees) values ($1,$2,$3,$4) Returning *',[Exhibition_Id,user_id,registration_date,number_of_attendees]);
      res.status(200).send({ success : true, message : "User Successfully Registered" , user : reg.rows[0]});
 } catch(error)
 {
    res.status(500).json("Server error Please try again..");
    console.error("Server error Please try again..", error);

 }

});

//Getting all Visitor registrations(View all registrations)
app.get('/PepsArts/Exhibitions/Get/Registrations', async (req,res) =>{

    try{
        const result = await pool.query('Select Exhibition_Registration.id, Exhibition_Registration.user_id, Exhibition_Registration.registration_date,  Exhibition_Registration.number_of_attendees, Exhibition.name From Exhibition_Registration  JOIN Exhibition On Exhibition_Registration.exhibition_id = Exhibition.id ');
        res.status(200).send(result.rows); // sending all the rows from table

    }catch(error)
    {
        res.status(500).send("error getting Users"); // sending all the rows from table
        console.error("error with server!");
    }
 });

 /* ---------------------------Artist data ----------------------------------------*/
 
 // Add Artist
app.post('/PepsArts/Artists', async (req, res) => {

  const {
    name,
    surname,
    biography,
    email,
    phone_number,
    country,
    city,
    date_created
  } = req.body;

  

  try {
    console.log("incoming artist data", req.body);
    const result = await pool.query(
      `INSERT INTO Artist (name, surname, biography, email, phone_number, country, city, date_created)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [name,
    surname,
    biography,
    email,
    phone_number,
    country,
    city,
    date_created]
    );

    res.status(200).json({ success: true, artist: result.rows[0] });
  } catch (error) {
    console.error("Error adding Artist:", error);
    res.status(500).json({ success: false, message: 'Server error while creating ArtPiece' });
  }

});
 //Get all Artists

 app.get('/PepsArts/Artists', async (req,res) =>{

    try{
        const result = await pool.query('Select * From Artist ');
        
        if (result.rowCount === 0) {
            return res.status(404).json({ success : false, message: 'Artists not found' });
          }

          res.status(200).send(result.rows); // sending all the rows from table
    }catch(error)
    {
        res.status(500).send("error getting Artists"); // sending all the rows from table
        console.error("error with server!");
    }
 });
 

 //Update Artist
 
 app.put('/PepsArts/Artists/:id', async (req,res)=>{
    const Id = req.params.id;
    const {Name,Surname,Biography,Email,PhoneNumber,Country,City,DateCreated}= req.body;
try{
    const result = await pool.query('UPDATE Artist SET name=$1, surname=$2, biography=$3, email=$4, phone_number=$5, country =$5,  city=$6, date_created =$7 where id=$8',[Name,Surname,Biography,Email,PhoneNumber,Country,City,DateCreated,Id]);
    

     if (result.rowCount === 0) {
        return res.status(404).json({ success : false, message: 'Artist not found' });
      }
 res.status(200).send(req.rows[0]);
}catch(Error)
{
    res.status(500).send("error adding Exhibition"); // sending all the rows from table
    console.error("error with server!");
}

 }); 


 //get single Artist
 app.get('/PepsArts/Artists/:id', async (req,res) =>{
    const Id = req.params.id;
      try{
          const result = await pool.query('Select * From Artist where id=$1',[Id]);
         
          if (result.rowCount === 0) {
            return res.status(404).json({ success: false, message: 'Artist not found' });
          }
   res.status(200).send(result.rows[0]); // sending all the rows from table

      }catch(error)
      {
          res.status(500).send("error getting Artist"); // sending all the rows from table
          console.error("error with server!");
      }
   });
 
 //delete a Artist
 app.delete('/PepsArts/Artists/:id', async (req, res) => {
    const resourceId = req.params.id;
  
    try {
      const result = await pool.query('DELETE FROM Artist WHERE id = $1', [resourceId]);
  
      if (result.rowCount === 0) {
        return res.status(404).json({ success: false, message: 'Artist not found' });
      }
  
      res.status(200).json({ success: true, message: 'Artist deleted successfully' });
    } catch (err) {
      console.error('Error deleting resource:', err);
      res.status(500).json({ message: 'Server error' });
    }
  });

/* ---------------------------Art Piece data ----------------------------------------*/

// Add Art Piece

app.post('/PepsArts/ArtPieces', async (req, res) => {
//const Filename = req.file.originalname;
//const fileBuffer = req.file.buffer;
    //,Upload.single('image_url')

  const {
    title,
    description,
    estimatedValue,
    status,
  date_created,
  image_url,
  
    artist_id
  } = req.body;
//const formattedDate = new Date(DateCreated).toISOString();
  console.log("Incoming Art piece data "+ req.body);
    //console.log("Incoming Art piece data "+ req.file);


    //delete this after  

 


  try {
    console.log("Incoming Art piece data "+ req.body);
    console.log("Incoming Art piece data "+ req.file);
    const result = await pool.query(
      `INSERT INTO ArtPiece (title, description, estimated_value, artist_id, status, date_created, image_url  )
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [title, description, estimatedValue, artist_id, status, date_created, image_url ]
    );

    res.status(200).json({ success: true, artPiece: result.rows[0] });
  } catch (error) {
    console.error("Error adding ArtPiece:", error);
    res.status(500).json({ success: false, message: 'Server error while creating ArtPiece' });
  }
 
});

//Update Art Piece

 
app.put('/PepsArts/ArtPieces/:id', async (req,res)=>{

   
    const Id = req.params.id;
    const {Title,Description,Estimated_Value,Status,DateCreated,Artist_Id}= req.body;
try{
  console.log("Incoming Art piece data ", req.body);
    const result = await pool.query('UPDATE ArtPiece SET title=$1, description = $2, estimated_value = $3, status=$4, date_created =$5 , artist_id=$6 where id=$7',[Title,Description,Estimated_Value,Status,DateCreated,Artist_Id,Id]);
    

     if (result.rowCount === 0) {
        return res.status(400).json({ message: 'ArtPiece not found' });
      }
       res.status(200).json(result.rows[0]);

}catch(Error)
{
    res.status(500).send("error adding ArtPiece"); // sending all the rows from table
    console.error("error with server! updating artpiece");
}

 }); 


 //get single Art Piece
 app.get('/PepsArts/ArtPieces/:id', async (req,res) =>{
    const Id = req.params.id;
      try{
          const result = await pool.query('Select * From Artpiece where id=$1',[Id]);
          

          if (result.rowCount === 0) {
            return res.status(404).json({ success : false, message: 'ArtPiece not found' });
          }
  res.status(200).send(result.rows[0]); // sending all the rows from table
      }catch(error)
      {
          res.status(500).send("error getting ArtPiece"); // sending all the rows from table
          console.error("error with server!");
      }
   });




//Delete and Art Piece
  app.delete('/PepsArts/Artpieces/Delete/:id', async (req, res) => {
    const resourceId = req.params.id;
  
    try {
      const result = await pool.query('DELETE FROM ArtPiece WHERE id = $1', [resourceId]);
  
      if (result.rowCount === 0) {
        return res.status(404).json({ success : false, message: 'ArtPiece not found' });
      }
  
      res.status(200).json({ success : true, message: 'Art Piece deleted successfully' });
    } catch (err) {
      console.error('Error deleting resource:', err);
      res.status(500).json({ status : false, message: 'Server error' });
    }
  });

  // get art piece 2
app.get('/PepsArts/ArtPieces/Display/:id', async (req, res)=> {
  const Id = req.params.id;
  try{
const result = await pool.query('Select * From ArtPiece where id=$1', [Id]);
if(result.rows.length=== 0)
{
  return res.status(404).json({error : 'Art piece not found'});
}
const art = result.rows[0];
const base64Image = art.buffer ? Buffer.from(art.buffer).toString('base64') : null;


res.status(200).json({
id : art.id,
Title : art.title,
Description : art.description,
Artist_Id : art.artist_id,
Status: art.status,
Filename : art.filename,
ImageBase64 : base64Image,
DateCreated : art.date_created

});


  }catch(err)
  {
    console.error(err);
res.status(500).send('Server error getting Art piece');
  }

});
  

 //get art pieces
 app.get('/PepsArts/ArtPieces', async (req,res) =>{

    try{
        const result = await pool.query('Select * From ArtPiece');
       
        if (result.rowCount === 0) {
            return res.status(404).json({ status : false, message: 'Art pieces not found' });
          }
           res.status(200).send(result.rows); // sending all the rows from table
    }catch(error)
    {
        res.status(500).send("error getting ArtPieces"); // sending all the rows from table
        console.error("error with server!");
    }
 });

 

 /* ---------------------------User data ----------------------------------------*/

 app.get('/PepsArts/Users', async (req,res) =>{

    try{

        const result = await pool.query('Select * From Users');
        res.status(200).send(result.rows); // sending all the rows from table

    }catch(error)
    {
        res.status(500).send("error getting Users"); // sending all the rows from table
        console.error("error with server!");
    }
 });

 // handles user login
 app.post('/PepsArts/Login', async (req,res)=>{
const {email , password}= req.body;


try{
  console.log('login data :', req.body);
  
    const result = await pool.query('Select * from Users where email = $1 ',[email]);
    if (result.rowCount === 0) {
            return res.status(404).json({ status : false, message: 'Error, User not found!' });
          }
    const User = result.rows[0];

    if(User.password == password)
    {
   return res.status(200).send({ success: true, message : "Successfully Logged in",
    Role : User.role,
Name : User.first_name,
Id : User.id});
    }
    
    const isMatch = await bcrypt.compare(password, User.password);
    if(isMatch)
    {
     return  res.status(200).send({ success: true,  message : "Successfully Logged in",
    Role : User.role,
Name : User.first_name,
Id : User.id});
    }
    
        res.status(400).send("Login not Successfully, wrong Password or Email");
    

}catch(error)
{
    res.status(500).json("Server error Please try again..");
    console.error("Server error Please try again..", error);
}
});

//login Mobile 
app.post('/PepsArts/Login/Mobile', async (req,res)=>{
const {Email , Password}= req.body;


try{
  console.log('login data :', req.body);
  
    const result = await pool.query('Select * from Users where email = $1 ',[Email]);
    if (result.rowCount === 0) {
            return res.status(404).json({ status : false, message: 'Error, User not found!' });
          }
    const User = result.rows[0];

    if(User.password == Password)
    {
   return res.status(200).send({ success: true, message : "Successfully Logged in",
    Role : User.role,
Name : User.first_name,
Id : User.id});
    }
    
    const isMatch = await bcrypt.compare(password, User.password);
    if(isMatch)
    {
     return  res.status(200).send({ success: true,  message : "Successfully Logged in",
    Role : User.role,
Name : User.first_name,
Id : User.id});
    }
    
        res.status(400).send("Login not Successfully, wrong Password or Email");
    

}catch(error)
{
    res.status(500).json("Server error Please try again..");
    console.error("Server error Please try again..", error);
}
});

// adding




//Normal User registration
app.post('/PepsArts/Register', async (req,res)=>{
    const {first_name,last_name,gender,age,email,phone_number,password,role,datecreated}= req.body;
   
    try{
      console.log("register data ", req.body);
       var result = await pool.query('Select * From Users where email = $1 ',[email]);
        if(result.rowCount > 0)
        {
   res.status(400).send("User Already registered!");
        }

        //hashing the password for security
        //const hashPassword = await bcrypt.hash(password,10);
   var reg = await pool.query('Insert INTO Users (first_name, last_name, gender, age, email, password, phone_number, role, datecreated) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) Returning *',[first_name,last_name,gender,age,email,password,phone_number,role,datecreated]);
         res.status(200).send({ success : true, message : "User Successfully Registered" , user : reg.rows[0]});
    } catch(error)
    {
       res.status(500).json("Server error trying to register, Please try again..");
       console.error("Server error Please try again..");
   
    }
   
   
   
   
   
   });


/* ---------------------------Status for Exhibition and Art Piece data ----------------------------------------*/



//Updating Status for Exhibition
app.put('/PepsArts/Exhibitions/Status/:id', async (req,res)=>{
    const Id = req.params.id;
    const {status}= req.body;
try{
  console.log("Exhibition status incoming data ", req.body);
  console.log("Exhibition status incoming data id : ", req.params.id);
    const result = await pool.query('UPDATE Exhibition SET status=$1 where id=$2 Returning * ',[status,Id]);
    if (result.rowCount === 0) {
        return res.status(404).json({success : false, message: 'Exhibition not found and failed to update status' });
      }
      res.status(200).send({success : true, message : 'Successfully edited Exhibition status'});
}catch(Error)
{
    res.status(500).send("error updating Exhibition status"); // sending all the rows from table
    console.error("error with server!");
}

 }); 

//Updating Status for ArtPiece
app.put('/PepsArts/ArtPieces/Status/:id', async (req,res)=>{
    const Id = req.params.id;
    const {Status}= req.body;
try{
    const result = await pool.query('UPDATE ArtPiece SET status=$1 where id=$2',[Status,Id]);
    if (result.rowCount === 0) {
        return res.status(404).json({ message: 'ArtPiece not found and failed to update status' });
      }
      res.status(200).send({success : true, message : 'Successfully edited status'});
}catch(Error)
{
    res.status(500).send("error adding ArtPiece"); // sending all the rows from table
    console.error("error with server!");
}

 }); 


 /* ---------------------------Reports data for management ----------------------------------------*/

//get Popular Exhibition reports
app.get('/PepsArts/Reports/PopularExhibitions', async (req,res) =>{

    try{
        const result = await pool.query('Select Exhibition.id, Exhibition.name, SUM(Exhibition_Registration.number_of_attendees) As total_attendees From Exhibition_Registration  JOIN Exhibition On Exhibition_Registration.exhibition_id = Exhibition.id Group By Exhibition.id, Exhibition.name Order By Total_Attendees DESC');
       
        if (result.rowCount === 0) {
            return res.status(404).json({ success : false, message: 'Popular Exhibitions not found' });
          }

           res.status(200).send(result.rows); // sending all the rows from table
    }catch(error)
    {
        res.status(500).send("error getting Popular Exhibitions"); // sending all the rows from table
        console.error("error with server!");
    }
 });

 //get Visitor Demographics reports
app.get('/PepsArts/Reports/VisitorDemographics', async (req,res) =>{

    try{
        const result = await pool.query('Select Users.gender, Count(*) As total_visitors, AVG(Users.age) As average_age From Exhibition_Registration JOIN Users On Exhibition_Registration.user_id = Users.id Group By Users.gender');
       
        if (result.rowCount === 0) {
            return res.status(404).json({ success : false , message: 'Visitor demographic report not found' });
          }

           res.status(200).send(result.rows); // sending all the rows from table
    }catch(error)
    {
        res.status(500).send("error Visitor demographic report not found"); // sending all the rows from table
        console.error("error with server!");
    }
 });

 //get ArtPiece Display reports
app.get('/PepsArts/Reports/ArtPieceDisplay', async (req,res) =>{

    try{
        const result = await pool.query("Select id, title, status from ArtPiece where status = 'Available' ");
       
        if (result.rowCount === 0) {
            return res.status(404).json({ success: false, message: 'ArtPieces  not found' });
          }

           res.status(200).send(result.rows); // sending all the rows from table
    }catch(error)
    {
        res.status(500).send("error getting ArtPiece Displayed data"); // sending all the rows from table
        console.error("error with server!");
    }
 });






 // listening for requests
 const Port = 2025;
 app.listen(Port,'0.0.0.0',()=>{
console.log(`Peps Arts  Server Listening to port http://localhost:${Port}`);

 });

