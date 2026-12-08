/**
 * Seeds a dedicated Volume 3 QA test account directly into the configured PostgreSQL database.
 *
 * Credentials:
 *   Email:    vol3test@perpetual-renewal.local
 *   Password: Vol3Test2026!@#
 *
 * State:
 *   - Chapters 1–4 cleared (all 14 Vol 1-2 Zodiac trials done)
 *   - All 9 Echoes awakened (including 【灵闻】【探囊】【爆燃】【劲风】)
 *   - Standing at Chapter 5 「炽灰矿坑」 (10, 50) with all anchors up to Deadwood unlocked for fast testing
 */
import fs from "node:fs";
import path from "node:path";
import { randomBytes, randomUUID, scrypt } from "node:crypto";
import { PrismaClient } from "@prisma/client";

// Load .env.local into process.env without extra dependencies
const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const TEST_EMAIL = "vol3test@perpetual-renewal.local";
const TEST_PASSWORD = "Vol3Test2026!@#";
const TEST_NICKNAME = "第三卷测试员";

function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = randomBytes(16);
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, key) => {
      if (err) reject(err);
      else resolve(`scrypt-v1$${salt.toString("hex")}$${key.toString("hex")}`);
    });
  });
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const passwordHash = await hashPassword(TEST_PASSWORD);
    const now = new Date();
    const iso = now.toISOString();

    const user = await prisma.user.upsert({
      where: { email: TEST_EMAIL },
      update: { nickname: TEST_NICKNAME },
      create: {
        email: TEST_EMAIL,
        nickname: TEST_NICKNAME,
        timezone: "Asia/Shanghai",
        language: "zh-CN"
      }
    });

    await prisma.authCredential.upsert({
      where: { userId: user.id },
      update: {
        passwordHash,
        sessionVersion: randomUUID(),
        emailVerifiedAt: now
      },
      create: {
        userId: user.id,
        passwordHash,
        sessionVersion: randomUUID(),
        emailVerifiedAt: now
      }
    });

    const worldState = {
      userId: user.id,
      revision: 1,
      updatedAt: iso,
      roomId: "room-ashpit",
      x: 10,
      y: 50,
      facing: "right",
      abilities: ["origin", "shift", "craft", "leap", "verdant", "keen_ear", "snatch", "blaze", "gale"],
      dao: 99,
      inventory: {
        stone: 12,
        plank: 8,
        timber: 12,
        parts: 12,
        lantern_post: 4,
        flower_box: 4,
        fence: 6
      },
      rooms: [
        { id: "room-cabin", name: "起始小屋", templateId: "cabin", createdAt: iso },
        { id: "room-oldcity", name: "旧城环", templateId: "oldcity", createdAt: iso },
        { id: "room-rustyard", name: "锈铁仓库区", templateId: "rustyard", createdAt: iso },
        { id: "room-rainport", name: "沉雨黄门镇", templateId: "rainport", createdAt: iso },
        { id: "room-mistport", name: "迷雾沉船港", templateId: "mistport", createdAt: iso },
        { id: "room-ashpit", name: "炽灰矿坑", templateId: "ashpit", createdAt: iso },
        { id: "room-deadwood", name: "枯林猎场", templateId: "deadwood", createdAt: iso }
      ],
      anchors: [
        "oldcity:west",
        "oldcity:ring",
        "oldcity:canal",
        "oldcity:east",
        "rustyard:gate",
        "rustyard:mid",
        "rustyard:furnace",
        "rainport:pier",
        "rainport:bridge",
        "rainport:lighthouse",
        "mistport:quay",
        "mistport:lighthouse",
        "mistport:drydock",
        "mistport:altar",
        "ashpit:camp",
        "ashpit:hub",
        "ashpit:ring",
        "ashpit:hall",
        "deadwood:outpost",
        "deadwood:canyon",
        "deadwood:yard",
        "deadwood:dais"
      ],
      clearedGames: [
        "rustyard:ren_rat",
        "rustyard:ren_rabbit",
        "rustyard:di_goat",
        "rustyard:tian_goat",
        "rainport:ren_snake",
        "rainport:ren_pig",
        "rainport:di_horse",
        "mistport:ren_fog_snake",
        "mistport:ren_shadow_horse",
        "mistport:ren_harbor_snake",
        "mistport:di_iron_pig",
        "mistport:di_jade_snake",
        "mistport:di_gold_pig",
        "mistport:tian_horse"
      ],
      metAllies: [
        "ally:quiet_doctor",
        "ally:iron_guard",
        "ally:ash_scout",
        "ally:ferryman",
        "ally:bookkeeper",
        "ally:lighthouse_keeper",
        "ally:salvager"
      ],
      objects: [],
      actors: [],
      restoredTiles: {},
      events: [
        {
          id: randomUUID(),
          kind: "anchor",
          text: "【第三卷测试存档就绪】你已通关前四章、觉醒全部 9 项回响并抵达「炽灰矿坑」，可随时按 M 跃迁至炽灰矿坑 / 枯林猎场任意锚点体验全部 10 场第三卷生肖局！",
          at: iso
        }
      ]
    };

    await prisma.worldWorkspace.upsert({
      where: { userId: user.id },
      update: { revision: 1, state: worldState },
      create: { userId: user.id, revision: 1, state: worldState }
    });

    console.log("SUCCESS! Volume 3 Test Account seeded:");
    console.log(`  Email:    ${TEST_EMAIL}`);
    console.log(`  Password: ${TEST_PASSWORD}`);
    console.log(`  User ID:  ${user.id}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
