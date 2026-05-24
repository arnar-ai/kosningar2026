const { put } = require('@vercel/blob');

const HLUTAR = [
  ["Reykjavík", "Kópavogur", "Hafnarfjörður", "Akureyri", "Garðabær", "Mosfellsbær", "Reykjanesbær"],
  ["Akranes", "Múlaþing", "Árborg", "Fjallabyggð", "Borgarbyggð", "Ölfus", "Suðurnesjabær"],
  ["Skagafjörður", "Ísafjarðarbær", "Dalvíkurbyggð", "Vestmannaeyjar", "Rangárþing ytra", "Rangárþing eystra", "Norðurþing"],
  ["Skaftárhreppur", "Mýrdalshreppur", "Grímsnes- og Grafningshreppur", "Hrunamannahreppur", "Bláskógabyggð", "Flóahreppur", "Ásahreppur"],
  ["Húnavatnshreppur", "Skagabyggð", "Hörgársveit", "Svalbarðsstrandarhreppur", "Grýtubakkahreppur", "Tjörneshreppur", "Þingeyjarsveit"],
  ["Langanesbyggð", "Fjarðabyggð", "Sveitarfélagið Hornafjörður", "Grindavíkurbær", "Sandgerðisbær", "Garður", "Vogur"],
  ["Bolungarvíkurkaupstaður", "Reykhólahreppur", "Strandabyggð", "Kaldrananeshreppur", "Árneshreppur", "Dalabyggð", "Snæfellsbær"],
  ["Stykkishólmsbær", "Helgafellssveit", "Skorradalshreppur", "Hvalfjarðarsveit", "Kjósarhreppur", "Seltjarnarneskaupstaður"]
];

async function fetchForList(fetch, apiKey, list, nr) {
  console.log(`Sæki hluta ${nr} (${list.length} sveitarfélög): ${list.join(', ')}`);

  const prompt = `Þú ert sérfræðingur í íslenskum sveitarstjórnarkosningum 2026 (16. maí).

Gefðu mér JSON fylki fyrir þessi sveitarfélög: ${list.join(', ')}.

Notaðu þekkingu þína á kosningum 2026. Þekktar staðreyndir:
- Reykjavík: D 9, S 5, B 4, C 3, M 3. Viðræður í gangi. 23 fulltrúar, þarf 12.
- Kópavogur: D hreinn meirihluti 6/11. 
- Hafnarfjörður: D 27.7%, B 24.3%, S 17.8%, C 14.3%, M 11.4%. 13 fulltrúar.
- Akureyri: D myndar meirihluta, Berglind Ósk bæjarstjóri. 15 fulltrúar.
- Garðabær: D hreinn meirihluti. 9 fulltrúar.
- Mosfellsbær: D stærstur 5/11, viðræður við C.
- Reykjanesbær: D+M staðfest. 15 fulltrúar.
- Akranes: D+S halda. 11 fulltrúar.
- Múlaþing: D+B í viðræðum. 15 fulltrúar.
- Borgarbyggð: B meirihluti féll, D stærstur. 13 fulltrúar.
- Ölfus: D 5/7.
- Fjallabyggð: Jafnaðarmannafélag+D. 9 fulltrúar.
- Suðurnesjabær: S+óháðir 3, B 2, D 2, M 2. 11 fulltrúar.
- Svalbarðsstrandarhreppur: blendinn meirihluti. 5 fulltrúar.
- Tjörneshreppur: sjálfkjörinn. 5 fulltrúar.
- Kaldrananeshreppur: Finnur Ólafsson. 5 fulltrúar.
- Skagafjörður: meirihluti féll. 13 fulltrúar.
- Ísafjarðarbær: meirihluti féll. 11 fulltrúar.

Svaraðu AÐEINS með JSON fylki, engar backticks:
[{"nafn":"X","staða":"pending","meirihluti":"lýsing","flokkar":[],"fjoldi_fulltrua":5,"meirihluti_mark":3,"nidurstodur_2026":"","stjorn_2022":"Óþekkt","stjorn_2018":"Óþekkt"}]

Stöður: confirmed, talks, clear, pending.
Flokkar: D=Sjálfstæðisflokkur, B=Framsókn, S=Samfylking, V=Vinstrihreyfingin, C=Viðreisn, M=Miðflokkur, P=Píratar.`;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-5',
      max_tokens: 2000,
      messages: [{ role: 'user', content: prompt }]
    })
  });

  const aiData = await response.json();
  if (!aiData.content?.[0]) throw new Error('Óvænt svar: ' + JSON.stringify(aiData).slice(0, 200));

  const text = aiData.content[0].text;
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) throw new Error('JSON ekki fundið: ' + text.slice(0, 200));

  const result = JSON.parse(match[0]);
  console.log(`Hluti ${nr} lokið: ${result.length} sveitarfélög`);
  return result;
}

async function bida(sek) {
  console.log(`Bíð ${sek} sekúndur...`);
  await new Promise(r => setTimeout(r, sek * 1000));
}

async function main() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY vantar');
  if (!blobToken) throw new Error('BLOB_READ_WRITE_TOKEN vantar');

  const fetch = (await import('node-fetch')).default;
  console.log('Byrja uppfærslu...');

  let öll = [];
  for (let i = 0; i < HLUTAR.length; i++) {
    const nidurstodur = await fetchForList(fetch, apiKey, HLUTAR[i], i + 1);
    öll = [...öll, ...nidurstodur];
    if (i < HLUTAR.length - 1) await bida(30);
  }

  const result = { sveitarfelog: öll, uppfaert: new Date().toISOString() };
  await put('kosningar.json', JSON.stringify(result), {
    access: 'public',
    allowOverwrite: true,
    contentType: 'application/json'
  });

  console.log(`Lokið! ${öll.length} sveitarfélög vistuð.`);
}

main().catch(e => {
  console.error('Villa:', e.message);
  process.exit(1);
});
