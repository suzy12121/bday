const express = require('express');
const cors = require('cors');
const path = require('path');
const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('.'));

// API endpoint for quiz questions
app.post('/api/ask', async (req, res) => {
  try {
    const { question, answer } = req.body;
    
    if (!question || !answer) {
      return res.status(400).json({ error: 'Question and answer are required' });
    }

    // Get the generative model
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    
    // Create a prompt for the AI to evaluate the answer
    const prompt = `
You are a helpful assistant for a birthday game. A player has answered a question about their friend.

Question: ${question}
Player's Answer: ${answer}

Please provide a brief, encouraging response (1-2 sentences) that:
1. Acknowledges their answer
2. Gives positive feedback
3. Is friendly and birthday-themed

Keep it concise and fun!
`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    res.json({ reply: text });
  } catch (error) {
    console.error('Error processing question:', error);
    res.status(500).json({ error: 'Failed to process question' });
  }
});

// Serve the main game page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Start server
console.log('Starting server...');
app.listen(PORT, () => {
  console.log(`🎮 Birthday Game Server running on http://localhost:${PORT}`);
  console.log(`🎉 Ready to play!`);
});
