// 10 clearly-labelled DEMO stories read by neural AI voices (NOT real oral histories).
//   node src/seed-demo-10.js --audio <dir>            -> make the MP3 files only (no database, no upload)
//   node src/seed-demo-10.js --audio <dir> --add      -> upload them and add users + stories (fresh database)
//   node src/seed-demo-10.js --audio <dir> --apply    -> replace the audio/text of the demo stories already added
//   node src/seed-demo-10.js --clear                  -> remove everything this script added
// Demo users use the email domain @demo.local and a random password nobody knows, so nobody can log in as them.
// Voices: Microsoft neural voices through the msedge-tts package. The text is original sample text written for
// this project. It should be read by a native speaker of each language before it is shown to the public.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DOMAIN = '@demo.local';
const DISCLOSURE = '\n\nAI NARRATION · DEMO CONTENT: original sample text read aloud by a neural AI voice. Not a real person and not a real oral history.';

// Spoken at the end of every recording, in the language of the story
const OUTRO = {
  en: 'This is a demo story, read by an AI voice, made for the Voices of Heritage sample archive.',
  hi: 'यह एक नमूना कहानी है, जिसे कृत्रिम बुद्धि की आवाज़ में सुनाया गया है। यह वॉइसेज़ ऑफ़ हेरिटेज के नमूना संग्रह के लिए बनाई गई है।',
  ta: 'இது ஒரு மாதிரிக் கதை. செயற்கை நுண்ணறிவுக் குரலில் சொல்லப்பட்டது. வாய்சஸ் ஆஃப் ஹெரிடேஜ் மாதிரி சேகரிப்புக்காக உருவாக்கப்பட்டது.',
  bn: 'এটি একটি নমুনা গল্প, কৃত্রিম বুদ্ধিমত্তার কণ্ঠে শোনানো। ভয়েসেস অফ হেরিটেজের নমুনা সংগ্রহের জন্য তৈরি।',
  gu: 'આ એક નમૂનાની વાર્તા છે, જે કૃત્રિમ બુદ્ધિના અવાજમાં સંભળાવવામાં આવી છે. તે વોઇસિસ ઓફ હેરિટેજના નમૂના સંગ્રહ માટે બનાવી છે.',
  mr: 'ही एक नमुना कथा आहे, कृत्रिम बुद्धिमत्तेच्या आवाजात सांगितलेली. ती व्हॉइसेस ऑफ हेरिटेज च्या नमुना संग्रहासाठी तयार केली आहे.',
};
const LOCALE = { en: 'en-IN', hi: 'hi-IN', ta: 'ta-IN', bn: 'bn-IN', gu: 'gu-IN', mr: 'mr-IN' };
const LANG_NAME = { en: 'English', hi: 'Hindi', ta: 'Tamil', bn: 'Bengali', gu: 'Gujarati', mr: 'Marathi' };

// slug, name, age group, region, place, theme, title, tags, lang, voice, rate, pitch, text
const STORIES = [
  ['baljeet', 'Baljeet Kaur', '60+', 'North India', 'Punjab', 'Festivals & Rituals', 'Lohri nights on the rooftop', 'lohri,punjab,bonfire',
    'hi', 'hi-IN-SwaraNeural', '-10%', '-2Hz',
    'हर साल जनवरी में हमारी गली के सब लोग हमारी छत पर लोहड़ी मनाने आते थे। पिताजी सूखी लकड़ियाँ और उपले सजाते थे, और जैसे ही आग जलती, हम उसमें मूँगफली, तिल और मक्के की फुल्लियाँ डालते थे। बच्चे आग के चारों ओर घूमकर गीत गाते थे। जो पड़ोसी सालभर बात नहीं करते थे, वे भी गजक और गुड़ बाँटते हुए साथ बैठ जाते थे। मुझे आज भी बालों में धुएँ की महक और ढोल की आवाज़ याद है। जब भी सर्दी आती है, मैं आँखें बंद करती हूँ और उस छत की हँसी सुन लेती हूँ।'],
  ['imran', 'Imran Ansari', '46–60', 'North India', 'Varanasi', 'Traditional Crafts', 'The loom that never sleeps', 'weaving,banarasi,loom',
    'hi', 'hi-IN-MadhurNeural', '-8%', '+0Hz',
    'हमारी गली में सूरज निकलने से पहले ही हथकरघे की खटखट शुरू हो जाती है। मेरे दादा ने मुझे सिखाया था कि नक्शे को ऐसे पढ़ो जैसे कोई कविता पढ़ता है, एक-एक धागा करके। एक रेशमी साड़ी बनाने में पूरा महीना लग जाता है, और डिज़ाइन कागज़ पर नहीं, हाथों में बसा होता है। बचपन में मैंने एक बार ढरकी गलत चला दी और किनारी बिगाड़ दी। दादा बस मुस्कुराए और बोले, फिर से शुरू करो। यही सीख मैं अपने बेटे को देता हूँ। करघा सब्र सिखाता है, और सब्र ही खानदानी हुनर को थामे रखता है।'],
  ['lakshmi', 'Lakshmi Menon', '60+', 'South India', 'Kerala', 'Festivals & Rituals', 'Onam morning and the flower carpet', 'onam,kerala,pookalam',
    'en', 'en-IN-NeerjaNeural', '-12%', '-2Hz',
    'On the first day of Onam, we children woke before the birds to pick flowers. Yellow marigolds, white jasmine and red hibiscus filled our baskets. My aunt drew the circle on the courtyard floor with a stick, and each of us got a ring to fill. By noon the pookalam glowed like a small sun. Then came the feast on a banana leaf, a dozen dishes, and my grandmother counting to be sure nobody was left out. The flowers faded in a day, but the feeling of making something together has stayed with me for sixty years.'],
  ['kamala', 'Kamala Iyer', '60+', 'South India', 'Tamil Nadu', 'Food & Recipes', 'Filter coffee and my grandmother', 'coffee,tamilnadu,family',
    'ta', 'ta-IN-PallaviNeural', '-8%', '+0Hz',
    'என் பாட்டி ஃபில்டர் காபி போடுவது ஒரு பிரார்த்தனை செய்வது போல இருக்கும். காலையில் வறுத்த புதிய கொட்டைகள், கையால் அரைத்து, எஃகு வடிகட்டியில் டிகாஷன் மெதுவாக இறங்கும்போது அவர் மெல்லப் பாடிக்கொண்டிருப்பார். எதையும் அளந்து போட மாட்டார். காபியே சொல்லும், இப்போது தயார் என்று என்பார். சிறிய எஃகு டம்ளரில், நுரை வரும் வரை உயரத்தில் இருந்து ஆற்றி குடிப்போம். வீடு முழுவதும் அதன் மணம் நிறைந்திருக்கும். இப்போது நான் இயந்திரம் பயன்படுத்துகிறேன், ஆனாலும் டம்ளரில் இருந்து டவராவுக்கு ஊற்றும் ஒவ்வொரு முறையும், பொறுமையாக இரு, நல்லவை மெதுவாகவே சொட்டும் என்ற அவர் குரல் கேட்கிறது.'],
  ['sudipto', 'Sudipto Banerjee', '46–60', 'East India', 'West Bengal', 'Childhood Memories', 'Durga Puja and the smell of shiuli', 'durgapuja,bengal,childhood',
    'bn', 'bn-IN-BashkarNeural', '-8%', '+0Hz',
    'ছোটবেলায় কলকাতায় প্রতিদিন সকালে ফুটপাতে ঝরে পড়া শিউলি ফুল গুনে গুনে দুর্গাপুজোর দিন গুনতাম। মা আমাদের নতুন জামা দিতেন, আর আমরা পায়ে ব্যথা না হওয়া পর্যন্ত প্যান্ডেলে প্যান্ডেলে ঘুরতাম। ঢাকের আওয়াজ, ধুনুচি নাচের ধোঁয়া, সব আমার স্মৃতিতে ছবির মতো আঁকা আছে। শেষ দিনে প্রতিমা নদীতে নিয়ে যাওয়ার সময় আমরা কাঁদতাম, আর বাবা বলতেন, ও তো বাড়ি ফিরে যাচ্ছে, আবার আসবে। প্রতি শরতে আমি সেই কথা বিশ্বাস করি, আর সত্যিই মা আসেন।'],
  ['rabi', 'Rabi Maharana', '31–45', 'East India', 'Odisha', 'Traditional Crafts', 'Colours of a Pattachitra morning', 'pattachitra,odisha,painting',
    'en', 'en-IN-PrabhatNeural', '-10%', '-1Hz',
    'In Raghurajpur, the painter\'s day starts with grinding colours. We make white from crushed conch shells, red from stone, and black from lamp soot. The canvas is cloth stiffened with tamarind paste, and the brush is a bamboo stick with buffalo hair. My father never used a pencil. He drew the outline straight in red. Our stories are of Lord Jagannath and the village, and every border has its own small pattern. It takes weeks to finish one painting, but when the last line is done, it feels like the whole street has breathed out together.'],
  ['hetal', 'Hetal Patel', '31–45', 'West India', 'Gujarat', 'Festivals & Rituals', 'Navratri evenings in our neighbourhood', 'navratri,garba,gujarat',
    'gu', 'gu-IN-DhwaniNeural', '-8%', '+0Hz',
    'હું નાની હતી ત્યારે નવરાત્રિ એટલે સોસાયટીના ચોકમાં સાંજો. વચ્ચે માટીનો દીવો મૂકતા અને તેની આસપાસ મોટા ગોળાકારમાં ગરબા રમતા. ચણિયાચોળીમાં સજ્જ કાકીઓ તાળીઓથી તાલ આપતી, અને ગીતો માતાજી અને પાકની વાતો કરતા. મેં દાદીના પગ જોઈને સ્ટેપ્સ શીખ્યા હતા. દર વર્ષે વધુ પરિવારો જોડાતા અને ગોળ મોટો થતો જતો. મને સૌથી વધુ એ ગમે છે કે અહીં કોઈ દર્શક નથી હોતું. નાનો હોય કે મોટો, ઝડપી હોય કે ધીમો, બધાને ગોળમાં ખેંચી લેવામાં આવે છે, અને ગોળ હંમેશાં જગ્યા કરી આપે છે.'],
  ['vijay', 'Vijay Kulkarni', '60+', 'West India', 'Maharashtra', 'Childhood Memories', 'Ganpati in our chawl', 'ganpati,mumbai,chawl',
    'mr', 'mr-IN-ManoharNeural', '-8%', '-2Hz',
    'मुंबईतल्या आमच्या चाळीत चाळीस खोल्या आणि एकच जिना होता, पण गणपतीच्या दहा दिवसांत तो राजवाड्यासारखा वाटायचा. मूर्ती परळच्या कारखान्यातून आणायची, मुलं गणपती बाप्पा मोरया म्हणत तिला उचलून आणायची. आम्ही कागदाची आणि थर्मोकोलची सजावट करायचो. रोज संध्याकाळी बायका आरतीला जमायच्या आणि मुलं मोदकांसाठी धावायची. शेवटच्या दिवशी आम्ही समुद्रावर जायचो, हजारो आवाज एकत्र, आणि एकाच वेळी रडायचो आणि जल्लोष करायचो. चाळीत त्या दिवसांत कोणी श्रीमंत नव्हता, कोणी गरीब नव्हता. फक्त शेजारी होतो, आणि शेजारी असणं हेच सगळ्यात चांगलं आहे.'],
  ['sukhram', 'Sukhram Gond', '60+', 'Central India', 'Madhya Pradesh', 'Folk Tales', 'Tales under the mahua tree', 'folktale,mahua,forest',
    'hi', 'hi-IN-MadhurNeural', '-14%', '-4Hz',
    'हमारे गाँव में फसल कटने के बाद बुज़ुर्ग बड़े महुए के पेड़ के नीचे कहानियाँ सुनाते थे। मुझे सबसे ज़्यादा पसंद थी उस बाघ की कहानी जो नगाड़े से डरता था। कहानी सुनाने वाला धीरे से आवाज़ नीची कर लेता, हम बच्चे आगे झुक जाते, और फिर वह अचानक ज़मीन पर थाप मारता और हम सब उछल पड़ते। ये कहानियाँ जंगल के बारे में सिखाती हैं, जानवरों का सम्मान करना और जो है उसे बाँटना। हमारे पास किताबें नहीं थीं, बस याददाश्त थी। मैं यही कहानियाँ अपने पोते-पोतियों को सुनाता हूँ, क्योंकि जो कहानी सुनाई न जाए, वह बिन सींचे पेड़ जैसी है।'],
  ['ananya', 'Ananya Gogoi', '18–30', 'North-East India', 'Assam', 'Village Life', 'Bihu drums by the river', 'bihu,assam,dhol',
    'en', 'en-IN-NeerjaExpressiveNeural', '-4%', '+3Hz',
    'In April, when the mustard fields turn to gold, Assam wakes up for Rongali Bihu. My village gathers near the river, and the boys play the dhol and the pepa while the girls dance in red and white mekhela chador. My grandmother sings old Bihu songs that no one has written down. We tie a gamosa around our elders to show respect, and we eat pitha and laru until we cannot move. I am young, but when I hear the drum, something older than me moves in my feet, and I know exactly where I come from.'],
];

// Silence for an MP3 of 24 kHz / 96 kbps / mono: each all-zero frame is 288 bytes = 24 ms of silence.
// Pauses are added between separately spoken sentences, because the free voice service does not accept SSML tags.
const silence = (ms) => {
  const frame = Buffer.alloc(288);
  Buffer.from([0xff, 0xf3, 0xa4, 0xc4]).copy(frame);
  return Buffer.concat(Array.from({ length: Math.round(ms / 24) }, () => frame));
};

async function makeAudio(dir) {
  const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
  fs.mkdirSync(dir, { recursive: true });
  for (const s of STORIES) {
    const [slug, , , , , , , , lang, voice, rate, pitch, text] = s;
    if (fs.existsSync(path.join(dir, `${slug}.mp3`))) { console.log(`${slug}.mp3 already made, skipping`); continue; }
    let tts;
    const connect = async () => {
      tts?.close();
      tts = new MsEdgeTTS();
      await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
    };
    await connect();
    const tmp = path.join(dir, `_${slug}`);
    fs.mkdirSync(tmp, { recursive: true });
    // The free service sometimes drops a connection, so retry a line on a fresh one
    const say = async (line, opts, maxAttempts = 25) => {
      for (let attempt = 1; ; attempt++) {
        try {
          const { audioFilePath } = await tts.toFile(tmp, line, opts);
          return fs.readFileSync(audioFilePath);
        } catch (e) {
          if (attempt >= maxAttempts) throw new Error(`${slug}: ${e.message} (line: ${line.slice(0, 30)}…)`);
          await new Promise((r) => setTimeout(r, Math.min(3000, 600 * attempt)));
          if (attempt % 2 === 0) await connect(); // alternate between the same and a fresh connection
        }
      }
    };
    // If a long sentence keeps failing, say it in pieces split at the commas
    const sayLine = async (line, opts) => {
      try { return await say(line, opts, 12); } catch (e) {
        const bits = line.split(/(?<=[,،])\s+/);
        if (bits.length < 2) return say(line, opts);
        const out = [];
        for (const [i, bit] of bits.entries()) out.push(await say(bit, opts), ...(i < bits.length - 1 ? [silence(200)] : []));
        return Buffer.concat(out);
      }
    };
    const parts = [silence(300)];
    for (const sentence of text.split(/(?<=[.।?!])\s+/)) {
      parts.push(await sayLine(sentence, { rate, pitch }), silence(/[?!]$/.test(sentence) ? 520 : 420));
    }
    parts.push(silence(500), await say(OUTRO[lang], { rate: '-4%', pitch }), silence(300));
    const out = path.join(dir, `${slug}.mp3`);
    fs.writeFileSync(out, Buffer.concat(parts));
    fs.rmSync(tmp, { recursive: true, force: true });
    tts.close();
    const size = fs.statSync(out).size;
    console.log(`${slug}.mp3  ${voice}  ${(size / 1024).toFixed(0)} KB  ~${Math.round(size / 12000)}s`);
  }
}

async function tagStory(db, id, tags) {
  for (const t of `${tags},ai-voice,demo`.split(',')) {
    await db.run('INSERT INTO tags (name) VALUES (?) ON CONFLICT DO NOTHING', t);
    await db.run('INSERT INTO story_tags (story_id, tag_id) SELECT ?::int, id FROM tags WHERE name = ? ON CONFLICT DO NOTHING', id, t);
  }
}

async function clear(db, storage) {
  const files = await db.all('SELECT s.media_path FROM stories s JOIN users u ON u.id = s.user_id WHERE u.email LIKE ?', `%${DOMAIN}`);
  for (const f of files) await storage.remove(f.media_path);
  const removed = await db.run('DELETE FROM users WHERE email LIKE ?', `%${DOMAIN}`);
  await db.run('DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM story_tags)');
  console.log(`Removed ${removed} demo users (their stories go with them)`);
}

async function addOrApply(dir, apply) {
  const bcrypt = require('bcryptjs');
  const db = require('./db');
  const storage = require('./storage');
  await db.init();
  const existing = (await db.get('SELECT COUNT(*) AS n FROM users WHERE email LIKE ?', `%${DOMAIN}`)).n;
  if (!apply && existing > 0) throw new Error(`${existing} demo users already exist. Use --apply to replace their audio, or --clear first.`);
  if (apply && existing === 0) throw new Error('No demo users found. Use --add instead.');

  for (const s of STORIES) {
    const [slug, name, age, region, place, theme, title, tags, lang, , , , text] = s;
    const file = path.join(dir, `${slug}.mp3`);
    if (!fs.existsSync(file)) throw new Error(`Missing audio: ${file}`);
    const stored = await storage.upload(file);
    const description = `${text}${DISCLOSURE}`;
    const narrator = `${name}, ${place}`;

    if (apply) {
      const row = await db.get(
        'SELECT s.id, s.media_path FROM stories s JOIN users u ON u.id = s.user_id WHERE u.email = ?', `${slug}${DOMAIN}`);
      if (!row) throw new Error(`No demo story for ${slug}`);
      await db.run('UPDATE stories SET media_path=?, description=?, language=?, narrator_name=? WHERE id=?',
        stored, description, LANG_NAME[lang], narrator, row.id);
      await db.run('UPDATE users SET language=? WHERE email=?', LANG_NAME[lang], `${slug}${DOMAIN}`);
      await tagStory(db, row.id, tags);
      await storage.remove(row.media_path); // the old robotic file
      console.log(`Updated: ${title} (${LANG_NAME[lang]})`);
    } else {
      const hash = bcrypt.hashSync(crypto.randomBytes(24).toString('hex'), 10);
      const { id: uid } = await db.get(
        'INSERT INTO users (name,email,password_hash,role,age_group,region,language) VALUES (?,?,?,?,?,?,?) RETURNING id',
        name, `${slug}${DOMAIN}`, hash, 'contributor', age, region, LANG_NAME[lang]);
      const { id } = await db.get(
        `INSERT INTO stories (user_id,title,description,media_path,media_type,region,language,theme,narrator_name,narrator_age_group,
         consent_given,status,views,plays,reviewed_at)
         VALUES (?,?,?,?,'audio',?,?,?,?,?,1,'approved',0,0, ${db.NOW}) RETURNING id`,
        uid, title, description, stored, region, LANG_NAME[lang], theme, narrator, age);
      await tagStory(db, id, tags);
      console.log(`Added: ${title} (${region})`);
    }
  }
  await db.close();
}

(async () => {
  const args = process.argv.slice(2);
  const dir = args[args.indexOf('--audio') + 1];
  if (args.includes('--clear')) {
    require('dotenv').config();
    const db = require('./db'); const storage = require('./storage');
    await clear(db, storage); await db.close(); return;
  }
  if (!args.includes('--audio') || !dir) throw new Error('Usage: --audio <dir> [--add | --apply]  |  --clear');
  if (args.includes('--add') || args.includes('--apply')) { require('dotenv').config(); await addOrApply(dir, args.includes('--apply')); }
  else await makeAudio(dir);
})().catch((e) => { console.error(e.message || e); process.exitCode = 1; });
