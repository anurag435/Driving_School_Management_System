import express from 'express';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());
app.get('/api/health', (req, res) => res.json({ ok: true }));

export default app;




// import express from 'express';
// import cors from 'cors';
// import authRoutes from './routes/authRoutes.js';
// import enquiryRoutes from './routes/enquiryRoutes.js';

// const app = express();
// app.use(cors());
// app.use(express.json());

// app.get('/api/health', (req, res) => res.json({ ok: true }));
// app.use('/api/auth', authRoutes);
// app.use('/api/enquiries', enquiryRoutes);

// app.use((err, req, res, next) => {
//   if (err.name === 'ValidationError' || err.name === 'CastError') {
//     return res.status(400).json({ message: err.message });
//   }
//   if (err.code === 11000) return res.status(409).json({ message: 'Already exists' });
//   console.error(err);
//   res.status(500).json({ message: 'Something went wrong' });
// });

//  export default app;