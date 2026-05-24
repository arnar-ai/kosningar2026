const { list } = require('@vercel/blob');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  try {
    const fetch = (await import('node-fetch')).default;
    const { blobs } = await list({ prefix: 'kosningar.json' });
    if (!blobs.length) return res.json({ sveitarfelog: [], uppfaert: null });
    const response = await fetch(blobs[0].url);
    const data = await response.json();
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
