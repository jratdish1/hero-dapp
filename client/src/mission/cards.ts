/** HERO Cards: the artwork and lists behind the NFT Collection page. Pictures and clips sit on the project's media store. */
const STORE = "https://d2xsxph8kpxj0f.cloudfront.net/310519663472861536";
const WORLD = `${STORE}/n6wZKBCrhC57u7dtf5EHg8`;
const RANK = `${STORE}/KCDTjud9tRyLDD264mUCsK`;

export type Shelf = "ranks" | "responders" | "world";
export interface CardArt {
  name: string;
  say: string;
  src: string;
  shelf: Shelf;
  /** Eight-second clip with music. */
  clip?: string;
}

export const ART: readonly CardArt[] = [
  { name: "Private (E-1)", say: "Common", src: `${RANK}/nft-private-e1-Yy9rYAR7xd75QbdjevTEnY.webp`, shelf: "ranks" },
  { name: "Sergeant (E-5)", say: "Rare", src: `${RANK}/nft-sergeant-e5-Qujwqya6Jo5YYtSJSiBfzm.webp`, shelf: "ranks" },
  { name: "Captain (O-3)", say: "Epic", src: `${RANK}/nft-captain-o3-Tt9MpLvXVJTotLpn6HWRvg.webp`, shelf: "ranks" },
  { name: "General (O-10)", say: "Mythic", src: `${RANK}/nft-general-o10-8QuVfgoUYWWC9CUZow3hn6.webp`, shelf: "ranks" },
  { name: "Firefighter", say: "First Responder", src: `${RANK}/nft-firefighter-aqshSw4jLasFvWD8VjJKDW.webp`, shelf: "responders" },
  { name: "Police Officer", say: "First Responder", src: `${RANK}/nft-police-4HcqiVtwhKaLbqvroziSKC.webp`, shelf: "responders" },
  { name: "EMT / Paramedic", say: "First Responder", src: `${RANK}/nft-emt-JaN4AJkoBPm9YSgMVjUvSs.webp`, shelf: "responders" },
  { name: "Firefighter", say: "United Kingdom", src: `${WORLD}/uk_firefighter_first_59e6b5df.png`, shelf: "world", clip: `${WORLD}/uk_firefighter_with_music_63551385.mp4` },
  { name: "Paramedic", say: "Japan", src: `${WORLD}/japan_paramedic_first_4125bbe1.png`, shelf: "world" },
  { name: "Military medic", say: "Nigeria", src: `${WORLD}/nigeria_military_medic_first_2a3aef70.png`, shelf: "world" },
  { name: "SAMU medic", say: "Brazil", src: `${WORLD}/brazil_samu_first_1c7e6dd7.png`, shelf: "world" },
  { name: "Marine", say: "United States", src: `${WORLD}/us_marine_combat_first_bb2a0e98.png`, shelf: "world", clip: `${WORLD}/us_marine_with_music_212595d5.mp4` },
  { name: "THW rescuer", say: "Germany", src: `${WORLD}/germany_thw_rescue_first_5b58b205.png`, shelf: "world" },
  { name: "Doctor", say: "India", src: `${WORLD}/india_female_doctor_first_85ba4079.png`, shelf: "world" },
  { name: "Firefighter", say: "South Korea", src: `${WORLD}/south_korea_firefighter_first_eeaf7bac.png`, shelf: "world", clip: `${WORLD}/south_korea_firefighter_with_music_8040edfb.mp4` },
  { name: "Paramedic", say: "Australia", src: `${WORLD}/australia_paramedic_first_56f572ef.png`, shelf: "world" },
  { name: "Cruz Roja paramedic", say: "Mexico", src: `${WORLD}/mexico_cruz_roja_first_18b422b0.png`, shelf: "world", clip: `${WORLD}/mexico_cruz_roja_with_music_dddf75f1.mp4` },
];

/** How the artwork is split, from the project's card list. */
export const GROUPS = [
  { name: "International Forces", count: 131, desc: "Military from 50+ nations worldwide" },
  { name: "First Responders", count: 105, desc: "Fire, police, EMS, rescue, medical" },
  { name: "Historical Warriors", count: 88, desc: "Warriors spanning 3,000+ years" },
  { name: "Special / Community", count: 66, desc: "Veteran transition stories, crypto" },
  { name: "US Army", count: 54, desc: "All ranks, specialties, diversity" },
  { name: "US Marines", count: 44, desc: "Semper Fi, all ranks and roles" },
  { name: "US Navy", count: 31, desc: "SEALs, pilots, corpsmen, officers" },
  { name: "US Air Force", count: 23, desc: "Pilots, PJs, Thunderbirds, cyber" },
  { name: "US Coast Guard", count: 10, desc: "Rescue swimmers, cutter crews" },
  { name: "US Space Force", count: 8, desc: "Guardians, cyber warriors, orbital ops" },
] as const;

export const RARITY = [
  { name: "Common", frame: "Bronze Metallic", count: "~112", pct: "20%" },
  { name: "Uncommon", frame: "Silver Metallic", count: "~111", pct: "20%" },
  { name: "Rare", frame: "Gold Metallic", count: "~166", pct: "30%" },
  { name: "Ultra Rare", frame: "Purple Diamond", count: "~111", pct: "20%" },
  { name: "Legendary", frame: "Holographic Rainbow", count: "~55", pct: "10%" },
] as const;

/** The headline cards. */
export const GRAILS = [
  { num: "001", name: "Devil Dog", codename: "US Marine Sergeant", category: "US Marines", rarity: "Legendary" },
  { num: "100", name: "Spartan", codename: "Spartan Warrior", category: "Historical", rarity: "Legendary" },
  { num: "200", name: "Valkyrie", codename: "Viking Warrior", category: "Historical", rarity: "Legendary" },
  { num: "300", name: "Ghost Rider", codename: "F-22 Raptor Pilot", category: "US Air Force", rarity: "Legendary" },
  { num: "400", name: "Veteran Barber", codename: "Veteran Entrepreneur", category: "Special", rarity: "Common" },
  { num: "480", name: "Diamond Hands", codename: "Veteran Crypto Trader", category: "Special", rarity: "Ultra Rare" },
  { num: "488", name: "Thunder Dreamer", codename: "Crazy Horse", category: "Historical", rarity: "Legendary" },
  { num: "493", name: "Spirit Chief", codename: "Sitting Bull", category: "Historical", rarity: "Ultra Rare" },
  { num: "503", name: "Last Pharaoh", codename: "Cleopatra", category: "Historical", rarity: "Legendary" },
  { num: "523", name: "King of Gold", codename: "Mansa Musa", category: "Historical", rarity: "Legendary" },
  { num: "543", name: "Zulu Thunder", codename: "Shaka Zulu", category: "Historical", rarity: "Legendary" },
  { num: "548", name: "World Conqueror", codename: "Genghis Khan", category: "Historical", rarity: "Legendary" },
  { num: "549", name: "Semper Fidelis", codename: "Iwo Jima Flag Raiser", category: "US Marines", rarity: "Legendary" },
  { num: "553", name: "Art of War", codename: "Sun Tzu", category: "Historical", rarity: "Legendary" },
  { num: "555", name: "VETS Forever", codename: "VETS Token", category: "Special", rarity: "Legendary" },
] as const;
