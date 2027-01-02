// Video stories for the "Watch Stories" section. Every entry says where it comes from:
//   footage  = real clips from Wikimedia Commons under open licences (credited to the filmmaker)
//   ai       = AI-generated videos (animated title card + neural-voice narration), for the demo storytellers
//   (none)   = recordings uploaded by storytellers themselves through the site
//   node src/seed-video-demo.js --footage <dir> --ai <dir>   -> upload and add
//   node src/seed-video-demo.js --clear                      -> remove what this script added
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('./db');
const storage = require('./storage');

const FOOTAGE_EMAIL = 'footage@archive.local';

// n matches footage/meta.json. Descriptions only state what the clip shows or what the source says about it.
const FOOTAGE = [
  [1, 'Holika Dahan: the Holi bonfire in Delhi', 'North India', 'Festivals & Rituals', null, 'holika-dahan,holi,bonfire,delhi',
    'Holika Dahan, the bonfire lit on the eve of Holi, filmed in Delhi in 2023. Neighbourhoods gather wood days before the festival and light the fire together at night.'],
  [2, 'Punjabi folk dance on stage, Shimla', 'North India', 'Festivals & Rituals', 'Punjabi', 'punjabi,folk-dance,bhangra,shimla',
    'Students perform a lively Punjabi folk dance on stage at a cultural fest at Himachal Pradesh University, Shimla.'],
  [3, 'Chari: the pot dance of Rajasthan', 'West India', 'Festivals & Rituals', null, 'chari,rajasthan,folk-dance',
    'Chari is a folk dance of Rajasthan in which women traditionally dance balancing pots on their heads. It shows the everyday life of Rajasthani women. A short clip filmed at night.'],
  [4, 'Garba at Navratri in Mehsana, Gujarat', 'West India', 'Festivals & Rituals', 'Gujarati', 'garba,navratri,gujarat',
    'People dance garba in circles during the Navratri festival in the city of Mehsana, Gujarat. Colourful clothes, music and a crowd of all ages.'],
  [5, 'Theyyam: a fire ritual of North Kerala', 'South India', 'Festivals & Rituals', 'Malayalam', 'theyyam,kerala,ritual,fire',
    'Theyyam is a folklore art form of Northern Kerala. This clip shows the performer Kandanarkelan in front of a large ritual fire.'],
  [6, 'Kathakali rasas by Padmasree Sadanam Balakrishnan', 'South India', 'Traditional Crafts', 'Malayalam', 'kathakali,kerala,rasa,classical-dance',
    'Kathakali rasas, presented by Padmasree Sadanam P. V. Balakrishnan. The rasas are the emotions an actor expresses, mostly with the face, in Kathakali.'],
  [7, 'Making paniyaram on a traditional pan', 'South India', 'Food & Recipes', 'Tamil', 'paniyaram,tamil-food,recipe',
    'Paniyaram, a South Indian snack, being cooked in a traditional pan with round hollows. Filmed for the TamilWiki media contest.'],
  [8, 'Durga Puja in Kolkata, 2017 (time-lapse)', 'East India', 'Festivals & Rituals', 'Bengali', 'durga-puja,kolkata,timelapse',
    'A time-lapse of the crowds and lights at a Durga Puja pandal in Kolkata, filmed in 2017.'],
  [9, 'Weaving a Tant saree on a handloom', 'East India', 'Traditional Crafts', 'Bengali', 'handloom,tant-saree,weaving,nadia',
    'A weaver works at a handloom making a Tant saree in Natun Phulia, Nadia district, West Bengal. Filmed in 2016.'],
  [10, 'Terracotta from Asharikandi, Assam', 'North-East India', 'Traditional Crafts', 'Assamese', 'terracotta,asharikandi,pottery,assam',
    'A potter shapes clay on the wheel in Asharikandi village, Dhubri district, Assam, a village known for its terracotta craft.'],
  [11, '17 tribes, one heartbeat: Hornbill Festival', 'North-East India', 'Festivals & Rituals', null, 'hornbill,nagaland,tribes,festival',
    'At the Hornbill Festival in Nagaland, 17 tribes come together. Here people in traditional dress perform a song and dance in the festival arena.'],
  [12, 'Har ke Muthiya: a Bundelkhandi folk song', 'Central India', 'Songs & Lullabies', 'Hindi', 'bundelkhand,folk-song',
    'A folk singer performs "Har ke Muthiya", a song in the Bundelkhandi language of the Bundelkhand region.'],
];

// AI videos for storytellers that already exist (email slug)
const AI = [
  ['lakshmi', 'Onam morning, told in a video', 'Story of the flower carpet (pookalam) on the first day of Onam.'],
  ['kamala', 'Filter coffee, told in a video', 'A grandmother\'s filter coffee ritual in Tamil Nadu, narrated in Tamil.'],
  ['sudipto', 'Durga Puja and shiuli, told in a video', 'A childhood memory of Durga Puja in Kolkata, narrated in Bengali.'],
];
// Length in seconds of the 10 audio stories, measured from the MP3 files
const AUDIO_SECONDS = { baljeet: 63, imran: 65, lakshmi: 54, kamala: 57, sudipto: 48, rabi: 62, hetal: 76, vijay: 68, sukhram: 70, ananya: 49 };

async function clear() {
  const files = await db.all("SELECT media_path FROM stories WHERE source_type IN ('footage','ai')");
  for (const f of files) await storage.remove(f.media_path);
  await db.run("DELETE FROM stories WHERE source_type IN ('footage','ai')");
  await db.run('DELETE FROM users WHERE email = ?', FOOTAGE_EMAIL);
  await db.run('DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM story_tags)');
  console.log('Removed the demo videos and the footage account');
}

async function tagStory(id, tags) {
  for (const t of tags.split(',')) {
    await db.run('INSERT INTO tags (name) VALUES (?) ON CONFLICT DO NOTHING', t);
    await db.run('INSERT INTO story_tags (story_id, tag_id) SELECT ?::int, id FROM tags WHERE name = ? ON CONFLICT DO NOTHING', id, t);
  }
}

async function main() {
  const args = process.argv.slice(2);
  await db.init();
  if (args.includes('--clear')) return clear();
  const footageDir = args[args.indexOf('--footage') + 1];
  const aiDir = args[args.indexOf('--ai') + 1];
  if (!footageDir || !aiDir) throw new Error('Usage: --footage <dir> --ai <dir>  |  --clear');
  if ((await db.get("SELECT COUNT(*) AS n FROM stories WHERE source_type IN ('footage','ai')")).n > 0) {
    throw new Error('Demo videos already exist. Run with --clear first so nothing is duplicated.');
  }
  const meta = JSON.parse(fs.readFileSync(path.join(footageDir, 'meta.json'), 'utf8'));

  // Audio lengths for the existing demo stories
  for (const [slug, secs] of Object.entries(AUDIO_SECONDS)) {
    await db.run("UPDATE stories SET duration_seconds = ? WHERE user_id IN (SELECT id FROM users WHERE email = ?) AND media_type = 'audio' AND duration_seconds IS NULL", secs, `${slug}@demo.local`);
  }

  // One account for the open-licensed footage. It is an archive, not a person.
  const hash = bcrypt.hashSync(crypto.randomBytes(24).toString('hex'), 10);
  const { id: archiveId } = await db.get(
    "INSERT INTO users (name,email,password_hash,role) VALUES ('Open Footage Archive',?,?,'contributor') RETURNING id", FOOTAGE_EMAIL, hash);

  for (const [n, title, region, theme, language, tags, description] of FOOTAGE) {
    const m = meta.find((x) => x.n === n);
    const file = path.join(footageDir, `${n}.webm`);
    if (!m || !fs.existsSync(file)) throw new Error(`Missing footage ${n}`);
    const { name, duration } = await storage.uploadInfo(file);
    const resized = m.used && m.used.includes('transcoded') ? ' (480p copy)' : '';
    const credit = `Video by ${m.author}, ${m.license}, via Wikimedia Commons${resized}. Open-licensed footage, not made by Voices of Heritage.`;
    const { id } = await db.get(
      `INSERT INTO stories (user_id,title,description,media_path,media_type,region,language,theme,narrator_name,consent_given,status,
         views,plays,reviewed_at,duration_seconds,source_type,credit,source_url)
       VALUES (?,?,?,?,'video',?,?,?,NULL,1,'approved',0,0, ${db.NOW}, ?, 'footage', ?, ?) RETURNING id`,
      archiveId, title, description, name, region, null, theme, duration, credit, m.page);
    await tagStory(id, `${tags},open-footage`);
    console.log(`Footage ${n}: ${title} (${duration}s)`);
  }

  for (const [slug, title, description] of AI) {
    const base = await db.get(
      `SELECT s.*, u.id AS uid FROM stories s JOIN users u ON u.id = s.user_id WHERE u.email = ? AND s.media_type = 'audio'`, `${slug}@demo.local`);
    if (!base) throw new Error(`Demo storyteller ${slug} not found`);
    const file = path.join(aiDir, `${slug}.webm`);
    const up = await storage.uploadInfo(file);
    // Recorded WebM has no duration header, so Cloudinary delivers it as MP4 (seekable, known length)
    const name = up.name.replace(/\.webm$/, '.mp4'), duration = up.duration;
    const { id } = await db.get(
      `INSERT INTO stories (user_id,title,description,media_path,media_type,region,language,theme,narrator_name,narrator_age_group,
         consent_given,status,views,plays,reviewed_at,duration_seconds,source_type,credit)
       VALUES (?,?,?,?,'video',?,?,?,?,?,1,'approved',0,0, ${db.NOW}, ?, 'ai', ?) RETURNING id`,
      base.uid, title, `${description}\n\n${base.description}`, name, base.region, base.language, base.theme, base.narrator_name, base.narrator_age_group,
      duration, 'AI-generated video: an animated title card with the same AI narration as the audio story. Not footage of a real person.');
    await tagStory(id, 'ai-generated,ai-voice,demo');
    console.log(`AI video: ${title} (${duration}s)`);
  }
}

main().catch((e) => { console.error(e.message || e); process.exitCode = 1; }).finally(() => db.close());
