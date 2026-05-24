const { put } = require('@vercel/blob');

const SVEITARFELOG_1 = [
  "Reykjavík", "Kópavogur", "Hafnarfjörður", "Akureyri", "Garðabær",
  "Mosfellsbær", "Reykjanesbær", "Akranes", "Múlaþing", "Árborg",
  "Fjallabyggð", "Borgarbyggð", "Ölfus", "Suðurnesjabær", "Skagafjörður",
  "Ísafjarðarbær", "Dalvíkurbyggð", "Vestmannaeyjar", "Rangárþing ytra",
  "Rangárþing eystra"
];

const SVEITARFELOG_2 = [
  "Skaftárhreppur", "Mýrdalshreppur", "Grímsnes- og Grafningshreppur",
  "Hrunamannahreppur", "Bláskógabyggð", "Flóahreppur", "Ásahreppur",
  "Húnavatnshreppur", "Skagabyggð", "Hörgársveit", "Svalbarðsstrandarhreppur",
  "Grýtubakkahreppur", "Tjörneshreppur", "Þingeyjarsveit", "Norðurþing",
  "Langanesbyggð", "Fjarðabyggð", "Sveitarfélagið Hornafjörður",
  "Grindavíkurbær", "Sandgerðisbær", "Garður", "Vogur",
  "Bolungarvíkurkaupstaður", "Reykhólahreppur", "Strandabyggð",
  "Kaldrananeshreppur", "Árneshreppur", "Dalabyggð", "Snæfellsbær",
  "Stykkishólmsbær", "Helgafellssveit", "Skorradalshreppur",
  "Hvalfjarðarsveit", "Kjósarhreppur", "Seltjarnarneskaupstaður"
];

async function fetchForList(fetch, apiKey, list) {
  const prompt = `Þú ert sérfræðingur í íslenskum sveitarstjórnarkosningum 2026 sem fóru fram 16. maí.

Notaðu web_search tólið til að leita að nýjustu fréttum um meirihlutaviðræður í eftirfarandi sveitarfélögum: ${list.join(', ')}.

Leitaðu að "sveitarstjórnarkosningar 2026 meirihluti [nafn sveitarfélags]" fyrir hvert sveitarfélag.

Þegar þú hefur sótt fréttirnar, skilaðu JSON fylki með þessum upplýsingum fyrir hvert sveitarfélag:
[{
  "nafn": "Reykjavík",
  "staða": "talks",
  "meirihluti": "Nákvæm lýsing á stöðu meirihlutaviðræðna",
  "flokkar": ["D","C"],
  "fjoldi_fulltrua": 23,
  "meirihluti_mark": 12,
  "nidurstodur_2026": "D:9 S:5 B:4 C:3 M:3",
  "stjorn_2022": "Samfylking, Framsókn, Viðreisn, Píratar",
  "stjorn_2018": "Samfylking, Vinstrihreyfingin, Píratar, Viðreisn"
}]

Mögulegar stöður: confirmed (meirihluti staðfestur), talks (viðræður í gangi), clear (hreinn meirihluti), pending (óvíst).
Flokkalyklar: D=Sjálfstæðisflokkur, B=Framsókn, S=Samfylking, V=Vinstrihreyfingin, C=Viðreisn, M=Miðflokkur, P=Píratar.
Svaraðu AÐEINS með JSON fylki að lokum, engar markdown backticks.`;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-5',
      max_tokens: 8000,
      tools: [{ type: 'web_search_20250305', name: 'web_search' }],
      messages: [{ role: 'user', content: prompt }]
    })
  });

  const aiData = await response.json();
  if (!aiData.content) throw new Error('Óvænt svar: ' + JSON.stringify(aiData));
  
  const textBlock = aiData.content.filter(b => b.type === 'text').pop();
  if (!textBlock) throw new Error('Enginn texti í svari');
  
  const match = textBlock.text.match(/\[[\s\S]*\]/);
  if (!match) throw new Error('JSON ekki fundið: ' + textBlock.text.slice(0, 300));
  return JSON.parse(match[0]);
}

module.exports = async (req, res) => {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'API lykill vantar' });

  try {
    const fetch = (await import('node-fetch')).default;

    const [hluti1, hluti2] = await Promise.all([
      fetchForList(fetch, apiKey, SVEITARFELOG_1),
      fetchForList(fetch, apiKey, SVEITARFELOG_2)
    ]);

    const sveitarfelog = [...hluti1, ...hluti2];
    const result = { sveitarfelog, uppfaert: new Date().toISOString() };

    await put('kosningar.json', JSON.stringify(result), {
      access: 'public',
      allowOverwrite: true,
      contentType: 'application/json'
    });

    res.json({ success: true, count: sveitarfelog.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
