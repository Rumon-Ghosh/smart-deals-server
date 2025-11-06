const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const app = express();
const admin = require("firebase-admin");
const port = process.env.PORT || 3000;
// console.log(process.env)
// middleware
app.use(cors());
app.use(express.json());


// var serviceAccount = require("./smart-deals-28420-firebase-adminsdk.json");
// index.js
const decoded = Buffer.from(process.env.FIREBASE_SERVICE_KEY, "base64").toString("utf8");
const serviceAccount = JSON.parse(decoded);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});


// const logger = (req, res, next) => {
//   console.log('logging information');
//   next()
// }

const verifyFareBaseToken = async (req, res, next) => {
  const authorization = req?.headers?.authorization;
  if (!authorization) {
    return res.status(401).send({message: 'unauthorized access'})
  }
  const token = authorization.split(' ')[1];
  if (!token) {
    return res.status(401).send({message: 'unauthorized access'}) 
  }
  // verify token

  try {
    const adminToken = await admin.auth().verifyIdToken(token);
    req.tokenEmail = adminToken.email;
    next()
  } catch {
    return res.status(401).send({message: 'unauthorized access'})
  }
}


const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASSWORD}@cluster0.ynr7m0a.mongodb.net/?appName=Cluster0`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

app.get('/', (req, res) => {
  res.send('Smart deals server is running.')
})

async function run() {
  try {
    // await client.connect();

    const smartDealsDB = client.db("SmartDealsDB");
    const smartDealsCollection = smartDealsDB.collection("products");
    const bidsCollection = smartDealsDB.collection("bids");
    const usersCollection = smartDealsDB.collection("users");

    app.post('/users', async (req, res) => {
      const newUser = req.body;
      const email = newUser.email;
      const query = { email: email };
      const existingUser = await usersCollection.findOne(query);
      if (existingUser) {
        return res.send({ message: 'User Already exist in the users collection.' });
      } else {
        const result = await usersCollection.insertOne(newUser);
        res.send(result);
      }
    })

    app.get('/products', async (req, res) => {
      // const sortFields = { price_max: -1 };
      // const projectFields = {title: 1, price_min: 1, price_max: 1, category: 1}
      // const cursor = smartDealsCollection.find().sort(sortFields).limit(5).skip(2).project(projectFields);
      // console.log(req.query)
      const email = req.query.email;
      const query = {};
      if (email) {
        query.email = email;
      }
      const cursor = smartDealsCollection.find(query);
      const result = await cursor.toArray();
      res.send(result)
    })

    app.get('/latest-products', async (req, res) => {
      const cursor = smartDealsCollection.find().sort({created_at: -1}).limit(6)
      const result = await cursor.toArray();
      res.send(result);
    })

    app.get('/products/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) }
      const result = await smartDealsCollection.findOne(query);
      res.send(result)
    })

    app.post('/products', async (req, res) => {
      const output = req.body;
      const newProduct = {
        ...output, 
        created_at: new Date(),
      };
      const result = await smartDealsCollection.insertOne(newProduct);
      res.send(result)
    })

    app.delete('/products/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await smartDealsCollection.deleteOne(query);
      res.send(result);
    })

    app.patch('/products/:id', async (req, res) => {
      const id = req.params.id;
      const updatedUser = req.body;
      const query = { _id: new ObjectId(id) };
      const update = {
        $set: {
          name: updatedUser.name,
          price: updatedUser.price,
        }
    }
      const options = {};
      const result = await smartDealsCollection.updateOne(query, update, options);
      res.send(result )
    })

    // all bids apis
    app.get('/bids', verifyFareBaseToken, async (req, res) => {
      // console.log('inside the API', req.headers)
      const email = req.query.email;
      const query = {};
      if (email) {
        if (email !== req.tokenEmail) {
          return res.status(403).send({ message: 'forbidden access' });
        }
        query.buyer_email = email;
        // console.log('after getting my bids' ,query)
      }
      const cursor = bidsCollection.find(query);
      const result = await cursor.toArray();
      res.send(result)
    })

    app.get('/bids/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await bidsCollection.findOne(query);
      res.send(result)
    })

    app.get('/products/bid/:productId', verifyFareBaseToken, async (req, res) => {
      const productId = req.params.productId;
      const query = { product: productId };
      const cursor = bidsCollection.find(query).sort({bid_price: -1})
      const result = await cursor.toArray();
      res.send(result)
    })

    app.post('/bids', async (req, res) => {
      const newBid = req.body;
      const result = await bidsCollection.insertOne(newBid);
      res.send(result)
    })

    app.delete('/bids/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) }
      const result = bidsCollection.deleteOne(query);
      res.send(result)
    })

    // await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    // await client.close();
  }
}
run().catch(console.dir);

app.listen(port, () => {
  console.log(`Smart deals server is running on port: ${port}`)
})