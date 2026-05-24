const { put } = require('@vercel/blob');

const HLUTAR = [
  ["Reykjavík", "Kópavogur", "Hafnarfjörður"],
  ["Akureyri", "Garðabær", "Mosfellsbær"],
  ["Reykjanesbær", "Akranes", "Múlaþing"],
  ["Árborg", "Fjallabyggð", "Borgarbyggð"],
  ["Ölfus", "Suðurnesjabær", "Skagafjörður"],
  ["Ísafjarðarbær", "Dalvíkurbyggð", "Vestmannaeyjar"],
  ["Rangárþing ytra", "Rangárþing eystra", "Norðurþing"],
  ["Skaftárhreppur", "Mýrdalshreppur", "Grímsnes- og Grafningshreppur"],
  ["Hrunamannahreppur", "Bláskógabyggð", "Flóahreppur"],
  ["Ásahreppur", "Húnavatnshreppur", "Skagabyggð"],
  ["Hörgársveit", "Svalbarðsstrandarhreppur", "Grýtubakkahreppur"],
  ["Tjörneshreppur", "Þingeyjarsveit", "Langanesbyggð"],
  ["Fjarðabyggð", "Sveitarfélagið Hornafjörður", "Grindavíkurbær"],
  ["Sandgerðisbær", "Garður", "Vogur"],
  ["Bolungarvíkurkaupstaður", "Reykhólahreppur", "Strandabyggð"],
  ["Kaldrananeshreppur", "Árneshreppur", "Dalabyggð"],
  ["Snæfellsbær", "Stykkishólmsbær", "Helgafellssveit"],
  ["Skorradalshreppur", "Hvalfjarðarsveit", "Kjósarhreppur"],
  ["Seltjarnarneskaupstaður"]
];

async function fetchForList(fetch, apiKey, list, nr) {
  console.log(`Hluti ${nr}: ${list.join(', ')}`);

  const prompt = `Sveitarstjórnarkosningar á Íslandi fóru fram 16. maí 2026. Gefðu mér JSON fylki fyrir þessi sveitarfélög: ${list.join(', ')}.

Svaraðu AÐEINS með JSON fylki, engar backticks:
[{"nafn":"X","staða":"pending","meirihluti":"lýsing á stöðu","flokkar":[],"fjoldi_fulltrua":5,"meirihluti_mark":3,"nidurstodur_2026":"D:2 S:1","stjorn_2022":"flokkur A, flokkur B","stjorn_2018":"flokkur A"}]

Stöður: confirmed=meirihluti staðfestur, talks=viðræður í gangi, clear=hreinn meirihluti, pending=óvíst.
Flokkar: D=Sjálfstæðisflokkur, B=Framsókn, S=Samfylking, V=Vinstrihreyfingin, C=Viðreisn, M=Miðflokkur, P=Píratar.`;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5',
      max_tokens: 800,
      messages: [{ role: 'user', content: prompt }]
    })
  });

  const aiData = await response.json();
  if (!aiData.content?.[0]) throw new Error('Villa: ' + JSON.stringify(aiData).slice(0, 200));
  const text = aiData.content[0].text;
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) throw new Error('JSON ekki fundið: ' + text.slice(0, 100));
  return JSON.parse(match[0]);
}

async function main() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY vantar');

  const fetch = (await import('node-fetch')).default;
  console.log('Byrja uppfærslu...');

  let öll = [];
  for (let i = 0; i < HLUTAR.length; i++) {
    try {
      const nidurstodur = await fetchForList(fetch, apiKey, HLUTAR[i], i + 1);
      öll = [...öll, ...nidurstodur];
      await new Promise(r => setTimeout(r, 3000));
    } catch(e) {
      console.error(`Villa í hluta ${i+1}:`, e.message);
    }
  }

  const result = { sveitarfelog: öll, uppfaert: new Date().toISOString() };
  await put('kosningar.json', JSON.stringify(result), {
    access: 'public',
    allowOverwrite: true,
    contentType: 'application/json'
  });

  console.log(`Lokið! ${öll.length} sveitarfélög vistuð.`);
}

main().catch(e => { console.error('Villa:', e.message); process.exit(1); });
