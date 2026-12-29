import fs from 'fs';
import path from 'path';
import Vec3 from 'vec3';
import * as skills from './library/skills.js';
import * as world from './library/world.js';
import { buildCommand, executeCommand } from './commands/index.js';

export const PROPERTY_BOUNDS = {
    minX: 278,
    maxX: 393,
    minZ: 500,
    maxZ: 606,
    minY: 118,
    maxY: 155,
    home: [384, 121, 557],
};

export const ALLOWED_CROPS = new Set([
    'wheat',
    'carrots',
    'potatoes',
    'beetroots',
    'sugar_cane',
    'bamboo',
    'melon',
    'pumpkin',
    'nether_wart',
    'sweet_berry_bush',
    'cocoa',
    'torchflower',
    'pitcher_plant',
]);

export const MATURE_AGE_MAP = {
    wheat: 7,
    carrots: 7,
    potatoes: 7,
    beetroots: 3,
    nether_wart: 3,
    cocoa: 2,
};

export const MATURE_AGE_CROPS = new Set(Object.keys(MATURE_AGE_MAP));

export const CROP_TO_SEED = {
    wheat: 'wheat_seeds',
    carrots: 'carrot',
    potatoes: 'potato',
    beetroots: 'beetroot_seeds',
    nether_wart: 'nether_wart',
    torchflower: 'torchflower_seeds',
    pitcher_plant: 'pitcher_pod',
};

export const PLANTABLE_SEEDS = new Set([
    'wheat_seeds',
    'carrot',
    'potato',
    'beetroot_seeds',
    'melon_seeds',
    'pumpkin_seeds',
    'torchflower_seeds',
    'pitcher_pod',
]);

export const LOG_TO_SAPLING = {
    oak_log: 'oak_sapling',
    birch_log: 'birch_sapling',
    spruce_log: 'spruce_sapling',
    jungle_log: 'jungle_sapling',
    acacia_log: 'acacia_sapling',
    dark_oak_log: 'dark_oak_sapling',
    cherry_log: 'cherry_sapling',
    pale_oak_log: 'pale_oak_sapling',
    mangrove_log: 'mangrove_propagule',
};

export const TREE_SOIL_BLOCKS = new Set([
    'dirt',
    'grass_block',
    'podzol',
    'coarse_dirt',
    'moss_block',
    'rooted_dirt',
]);

export const BONE_MEAL_MAX_AGE = {
    wheat: 7,
    carrots: 7,
    potatoes: 7,
    beetroots: 3,
    sweet_berry_bush: 3,
    cocoa: 2,
    melon_stem: 7,
    pumpkin_stem: 7,
    torchflower_crop: 1,
};

export const CHEST_CATEGORIES = {
    crops_food: new Set(['wheat', 'carrot', 'potato', 'beetroot', 'sugar_cane', 'bamboo', 'melon_slice', 'melon', 'pumpkin', 'sweet_berries', 'bread', 'baked_potato', 'cooked_beef', 'cooked_porkchop', 'cooked_mutton', 'cooked_chicken', 'pumpkin_pie', 'cookie', 'hay_block', 'cod', 'salmon', 'tropical_fish', 'pufferfish']),
    seeds_fert: new Set(['wheat_seeds', 'beetroot_seeds', 'melon_seeds', 'pumpkin_seeds', 'bone_meal', 'bone_block']),
    wood_orchard: new Set(['oak_log', 'birch_log', 'spruce_log', 'jungle_log', 'acacia_log', 'dark_oak_log', 'cherry_log', 'mangrove_log', 'pale_oak_log', 'oak_sapling', 'birch_sapling', 'spruce_sapling', 'jungle_sapling', 'acacia_sapling', 'dark_oak_sapling', 'cherry_sapling', 'stick', 'apple', 'charcoal', 'dried_kelp_block', 'dried_kelp', 'kelp']),
    animal_loot: new Set(['egg', 'brown_egg', 'blue_egg', 'feather', 'white_wool', 'black_wool', 'gray_wool', 'light_gray_wool', 'brown_wool', 'red_wool', 'yellow_wool', 'blue_wool', 'mutton', 'chicken', 'porkchop', 'beef', 'leather', 'rabbit_hide', 'rabbit_foot', 'milk_bucket']),
    valuables: new Set(['emerald', 'emerald_block', 'name_tag', 'saddle', 'enchanted_book', 'rotten_flesh', 'bone', 'string', 'arrow']),
};

function getItemCategory(itemName) {
    for (const [cat, set] of Object.entries(CHEST_CATEGORIES)) {
        if (set.has(itemName)) return cat;
    }
    return 'general';
}

export const ANIMAL_BREEDING_GUIDE = [
    { type: 'cow', foods: ['wheat'], keep: 0 },
    { type: 'mooshroom', foods: ['wheat'], keep: 0 },
    { type: 'sheep', foods: ['wheat'], keep: 0 },
    { type: 'goat', foods: ['wheat'], keep: 0 },
    { type: 'pig', foods: ['carrot', 'potato', 'beetroot'], keep: 12 },
    { type: 'chicken', foods: ['wheat_seeds', 'beetroot_seeds', 'melon_seeds', 'pumpkin_seeds', 'torchflower_seeds', 'pitcher_pod'], keep: 16 },
    { type: 'rabbit', foods: ['carrot', 'dandelion', 'golden_carrot'], keep: 12 },
    { type: 'horse', foods: ['apple', 'golden_carrot'], keep: 4 },
    { type: 'donkey', foods: ['apple', 'golden_carrot'], keep: 4 },
    { type: 'turtle', foods: ['seagrass'], keep: 0 },
    { type: 'fox', foods: ['sweet_berries'], keep: 4 },
    { type: 'sniffer', foods: ['torchflower_seeds'], keep: 2 },
];

export const EDIBLE_FOODS = [
    'bread',
    'cooked_beef',
    'cooked_porkchop',
    'cooked_chicken',
    'cooked_mutton',
    'baked_potato',
    'carrot',
    'apple',
    'melon_slice',
    'sweet_berries',
    'pumpkin_pie',
    'cookie',
    'potato',
    'beetroot',
];

const BLOCKED_SPOT_TTL_MS = 90000;
const PERSONAL_HOME_RADIUS = 10;

export function isInsideProperty(x, z, y = null) {
    const xzOk = x >= PROPERTY_BOUNDS.minX && x <= PROPERTY_BOUNDS.maxX &&
                 z >= PROPERTY_BOUNDS.minZ && z <= PROPERTY_BOUNDS.maxZ;
    if (!xzOk) return false;
    if (y !== null && (y < PROPERTY_BOUNDS.minY || y > PROPERTY_BOUNDS.maxY)) return false;
    return true;
}

export function clampToProperty(x, z) {
    return [
        Math.max(PROPERTY_BOUNDS.minX, Math.min(PROPERTY_BOUNDS.maxX, Math.round(x))),
        Math.max(PROPERTY_BOUNDS.minZ, Math.min(PROPERTY_BOUNDS.maxZ, Math.round(z))),
    ];
}

function posKey(pos) {
    return `${Math.floor(pos.x)},${Math.floor(pos.y)},${Math.floor(pos.z)}`;
}

function sortByHomeDistance(coordsList, homeArr = PROPERTY_BOUNDS.home) {
    const homeVec = new Vec3(...homeArr);
    return [...coordsList].sort((a, b) => homeVec.distanceTo(new Vec3(...a)) - homeVec.distanceTo(new Vec3(...b)));
}

function createDefaultState() {
    return {
        property: {
            home: [...PROPERTY_BOUNDS.home],
            bounds: {
                minX: PROPERTY_BOUNDS.minX,
                maxX: PROPERTY_BOUNDS.maxX,
                minZ: PROPERTY_BOUNDS.minZ,
                maxZ: PROPERTY_BOUNDS.maxZ,
                minY: PROPERTY_BOUNDS.minY,
                maxY: PROPERTY_BOUNDS.maxY,
            },
            personal_home: {
                bed: null,
                chest: null,
                crafting_table: null,
                furnace: null,
            },
            chest_contents: {},
            home_chests_map: {},
            chest_slots_map: {},
            beds: [],
            chests: [],
            crafting_tables: [],
            furnaces: [],
            farm_plots: {},
            plot_crops: {},
            patrol_points: [],
            world_atlas: null,
            last_scan: null,
        },
        live: {
            online: false,
            paused: false,
            is_sleeping: false,
            gamemode: 'unknown',
            ping_ms: 0,
            world_day: 1,
            weather: 'CLEAR',
            self_prompt_active: true,
            session_started_at: new Date().toISOString(),
            position: null,
            yaw: 0,
            speed_bps: 0,
            current_action: 'idle',
            target_pos: null,
            target_label: '',
            distance_to_target: null,
            trail: [],
            inside_boundary: true,
            cycle: 'DAY',
            time_of_day: 0,
            health: 20,
            hunger: 20,
            food_reserve: 0,
            seed_reserve: 0,
            surplus_items: 0,
            mature_ready: 0,
            mature_by_type: {},
            empty_farmland: 0,
            nearby_threats: [],
            map_points: {
                mature: [],
                empty: [],
            },
            inventory: {},
            current_thought: 'Initializing Farmer V9.0 brain...',
            last_command: '',
            last_output: '',
            updated_at: new Date().toISOString(),
        },
        history_series: [],
        stats: {
            tasks_completed: 0,
            tasks_failed: 0,
            crops_harvested: 0,
            harvested_by_type: {},
            crops_replanted: 0,
            bread_crafted: 0,
            items_stored: 0,
            food_consumed: 0,
            nights_slept: 0,
            patrols_completed: 0,
            recovery_attempts: 0,
            animals_bred: 0,
            soil_tilled: 0,
            crops_fertilized: 0,
            potatoes_baked: 0,
            trees_chopped: 0,
            saplings_planted: 0,
            charcoal_made: 0,
            eggs_hatched: 0,
            emeralds_earned: 0,
            torches_placed: 0,
            holes_repaired: 0,
            villagers_bred: 0,
            tools_crafted: 0,
            deliveries_done: 0,
            blocks_compressed: 0,
            bakery_crafted: 0,
            kelp_blocks_made: 0,
            animals_rescued: 0,
            golems_healed: 0,
            fish_caught: 0,
            gear_equipped: 0,
            chat_commands: 0,
            water_restored: 0,
            meats_cooked: 0,
            chests_crafted: 0,
            supplies_prestocked: 0,
            mobs_defeated: 0,
            gates_locked: 0,
            chests_consolidated: 0,
        },
        lessons: {
            blocked_spots: {},
            recent_failures: [],
            successful_methods: [],
        },
        brain_log: [],
    };
}

export class FarmerBrain {
    constructor(agentName) {
        this.agentName = agentName;
        this.filePath = path.join('./bots', agentName, 'farmer_brain.json');
        this.state = this.load();
        this._lastQuickRadarAt = 0;
        this._lastSaveAt = 0;
        this._patrolIndex = 0;
        this._skipHarvestUntil = 0;
        this._skipReplantUntil = 0;
        this._skipSleepUntil = 0;
        this._skipChestUntil = 0;
        this._skipRestockUntil = 0;
        this._skipHomeScanUntil = 0;
        this._skipRepairUntil = 0;
        this._skipBreedUntil = 0;
        this._skipBoneMealUntil = 0;
        this._skipTreeUntil = 0;
        this._skipTradeUntil = 0;
        this._skipTourUntil = 0;
        this._skipLightUntil = 0;
        this._skipVillagerBreedUntil = 0;
        this._skipDropSweepUntil = 0;
        this._skipFishUntil = 0;
        this._skipGearUntil = 0;
        this._skipHydrateUntil = 0;
        this._skipSupplyUntil = 0;
        this._skipDefendUntil = 0;
        this._skipPerimeterLockUntil = 0;
        this._skipConsolidateUntil = 0;
        this._lastCreeperAlertAt = 0;
        this._entityBreedCooldowns = {};
        this._fullChests = {};
    }

    load() {
        try {
            if (fs.existsSync(this.filePath)) {
                const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
                const def = createDefaultState();
                return {
                    property: {
                        ...def.property,
                        ...(raw.property || {}),
                        bounds: { ...def.property.bounds },
                        personal_home: { ...def.property.personal_home, ...(raw.property?.personal_home || {}) },
                    },
                    live: { ...def.live, ...(raw.live || {}) },
                    stats: { ...def.stats, ...(raw.stats || {}) },
                    lessons: { ...def.lessons, ...(raw.lessons || {}) },
                    brain_log: Array.isArray(raw.brain_log) ? raw.brain_log : [],
                    history_series: Array.isArray(raw.history_series) ? raw.history_series : [],
                };
            }
        } catch (err) {
            console.warn('Failed to load farmer_brain.json:', err.message);
        }
        return createDefaultState();
    }

    save(force = false) {
        const now = Date.now();
        if (!force && now - (this._lastSaveAt || 0) < 1200) return;
        this._lastSaveAt = now;
        try {
            fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
            const tmpPath = `${this.filePath}.tmp`;
            fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2));
            fs.renameSync(tmpPath, this.filePath);
        } catch (err) {
            try { fs.writeFileSync(this.filePath, JSON.stringify(this.state, null, 2)); } catch {}
        }
    }

    addBrainEvent(kind, message) {
        this.state.brain_log.unshift({
            at: new Date().toISOString(),
            kind,
            message: String(message).slice(0, 220),
        });
        if (this.state.brain_log.length > 25) {
            this.state.brain_log.length = 25;
        }
    }

    recordThought(thoughtText, commandName = '') {
        const clean = String(thoughtText || '').replace(/```[\s\S]*?```/g, '').trim();
        if (clean) {
            this.state.live.current_thought = clean.slice(0, 300);
            this.addBrainEvent('thought', clean);
        }
        if (commandName) {
            this.state.live.last_command = commandName;
        }
        this.state.live.updated_at = new Date().toISOString();
        this.save(true);
    }

    recordCommandResult(commandName, outputText) {
        this.state.live.last_command = commandName;
        const lines = String(outputText || '')
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter((l) => l && !l.startsWith('Found a path') && !l.startsWith('You have reached at') && !l.startsWith('Picked up '));
        const cleanOut = (lines.length ? lines.slice(-2).join(' | ') : String(outputText || '').trim()).slice(0, 300);
        this.state.live.last_output = cleanOut;
        this.state.live.current_action = 'idle';
        this.state.live.target_pos = null;
        this.state.live.target_label = '';
        this.state.live.distance_to_target = null;
        this.addBrainEvent('action', `${commandName} -> ${cleanOut || 'done'}`);
        this.state.live.updated_at = new Date().toISOString();
        this.save(true);
    }

    setActiveTarget(actionName, pos, label) {
        this.state.live.current_action = actionName;
        this.state.live.target_pos = pos ? [Math.floor(pos.x ?? pos[0]), Math.floor(pos.y ?? pos[1]), Math.floor(pos.z ?? pos[2])] : null;
        this.state.live.target_label = label || actionName;
        this.state.live.updated_at = new Date().toISOString();
        this.save();
    }

    isSpotBlocked(pos) {
        const key = posKey(pos);
        const until = this.state.lessons.blocked_spots[key];
        if (!until) return false;
        if (Date.now() > until) {
            delete this.state.lessons.blocked_spots[key];
            return false;
        }
        return true;
    }

    recordFailure(action, reason, pos = null) {
        this.state.stats.tasks_failed++;
        if (pos) {
            this.state.lessons.blocked_spots[posKey(pos)] = Date.now() + BLOCKED_SPOT_TTL_MS;
        }
        this.state.lessons.recent_failures.unshift({
            at: new Date().toISOString(),
            action,
            reason: String(reason).slice(0, 140),
        });
        if (this.state.lessons.recent_failures.length > 20) {
            this.state.lessons.recent_failures.length = 20;
        }
        this.addBrainEvent('failure', `${action}: ${reason}`);
        this.save(true);
    }

    recordSuccess(action, note) {
        this.state.stats.tasks_completed++;
        const entry = `${action}: ${note}`;
        if (!this.state.lessons.successful_methods.includes(entry)) {
            this.state.lessons.successful_methods.push(entry);
            if (this.state.lessons.successful_methods.length > 15) {
                this.state.lessons.successful_methods.shift();
            }
        }
        this.addBrainEvent('success', entry);
        this.save(true);
    }

    isNightOrStorm(bot) {
        const t = ((bot.time?.timeOfDay ?? 0) % 24000 + 24000) % 24000;
        const isNight = t >= 12542 && t <= 23458;
        const isThunder = Boolean(bot.isRaining && (bot.thunderState ?? 0) > 0);
        const phantomDue = this.state.live.last_slept_at && (Date.now() - this.state.live.last_slept_at > 3300000) && t >= 12000;
        return isNight || isThunder || Boolean(phantomDue);
    }

    countInventoryFood(bot) {
        const counts = world.getInventoryCounts(bot);
        let total = 0;
        for (const food of EDIBLE_FOODS) {
            total += counts[food] || 0;
        }
        return total;
    }

    countInventorySeeds(bot) {
        const counts = world.getInventoryCounts(bot);
        let total = 0;
        for (const seed of PLANTABLE_SEEDS) {
            total += counts[seed] || 0;
        }
        return total;
    }

    countSurplusItems(bot) {
        const counts = world.getInventoryCounts(bot);
        const reserve = {
            bread: 12,
            baked_potato: 12,
            wheat: 8,
            wheat_seeds: 32,
            carrot: 16,
            potato: 16,
            beetroot_seeds: 16,
            bone_meal: 16,
            coal: 8,
            charcoal: 8,
            oak_sapling: 8,
            birch_sapling: 8,
            spruce_sapling: 8,
            cherry_sapling: 8,
        };
        const depositTypes = [
            'wheat', 'sugar_cane', 'bamboo', 'melon_slice', 'pumpkin', 'beetroot', 'sweet_berries',
            'wheat_seeds', 'carrot', 'potato', 'beetroot_seeds', 'melon_seeds', 'pumpkin_seeds', 'bread', 'baked_potato',
            'bone_meal', 'oak_log', 'birch_log', 'spruce_log', 'jungle_log', 'acacia_log', 'dark_oak_log', 'cherry_log',
            'oak_sapling', 'birch_sapling', 'spruce_sapling', 'cherry_sapling', 'apple', 'stick', 'milk_bucket',
            'charcoal', 'emerald', 'egg', 'brown_egg', 'blue_egg', 'white_wool', 'feather',
        ];
        let surplus = 0;
        for (const item of depositTypes) {
            const extra = (counts[item] || 0) - (reserve[item] || 0);
            if (extra > 0) surplus += extra;
        }
        return surplus;
    }

    isMatureCrop(bot, block) {
        if (!block || !isInsideProperty(block.position.x, block.position.z, block.position.y)) return false;
        if (MATURE_AGE_MAP[block.name] !== undefined) {
            return block.metadata === MATURE_AGE_MAP[block.name];
        }
        if (block.name === 'sweet_berry_bush') {
            return (block.metadata ?? 0) >= 2;
        }
        if (block.name === 'sugar_cane' || block.name === 'bamboo') {
            const below = bot.blockAt(block.position.offset(0, -1, 0));
            const below2 = bot.blockAt(block.position.offset(0, -2, 0));
            // Target only the 2nd stalk from root so breaking it harvests upper stalks cleanly while keeping root intact
            return below?.name === block.name && below2?.name !== block.name;
        }
        if (block.name === 'melon' || block.name === 'pumpkin' || block.name === 'torchflower' || block.name === 'pitcher_plant') {
            return true;
        }
        return false;
    }

    scanProperty(bot, radius = 48) {
        const beds = [];
        const chests = [];
        const craftingTables = [];
        const furnaces = [];
        const matureCrops = [];
        const matureByType = {};
        const emptyFarmland = [];
        const trampledKeys = new Set();
        const plotSummary = {};
        const patrolBuckets = new Map();

        const blocks = bot.findBlocks({
            matching: (b) => {
                if (!b) return false;
                return b.name.includes('bed') ||
                    b.name === 'chest' || b.name === 'trapped_chest' || b.name === 'barrel' ||
                    b.name === 'crafting_table' || b.name === 'furnace' ||
                    b.name === 'farmland' ||
                    ALLOWED_CROPS.has(b.name);
            },
            maxDistance: radius,
            count: 1800,
        });

        let immatureRemain = 0;
        let immatureCount = 0;
        for (const pos of blocks) {
            if (!isInsideProperty(pos.x, pos.z, pos.y)) continue;
            const block = bot.blockAt(pos);
            if (!block) continue;

            if (block.name.includes('bed')) {
                beds.push([pos.x, pos.y, pos.z]);
            } else if (block.name === 'chest' || block.name === 'trapped_chest' || block.name === 'barrel') {
                const aboveBlk = bot.blockAt(pos.offset(0, 1, 0));
                const blockedAbove = block.name !== 'barrel' && aboveBlk && aboveBlk.boundingBox === 'block' &&
                    !aboveBlk.name.includes('chest') && !aboveBlk.name.includes('slab') &&
                    !aboveBlk.name.includes('stairs') && !aboveBlk.name.includes('glass') && !aboveBlk.name.includes('trapdoor');
                if (!blockedAbove) {
                    chests.push([pos.x, pos.y, pos.z]);
                }
            } else if (block.name === 'crafting_table') {
                craftingTables.push([pos.x, pos.y, pos.z]);
            } else if (block.name === 'furnace') {
                furnaces.push([pos.x, pos.y, pos.z]);
            } else if (block.name === 'farmland') {
                const above = bot.blockAt(pos.offset(0, 1, 0));
                if (above && above.name === 'air') {
                    emptyFarmland.push([pos.x, pos.y, pos.z]);
                }
                if (pos.z >= 547) {
                    for (let dx = -1; dx <= 1; dx++) {
                        for (let dz = -1; dz <= 1; dz++) {
                            if (dx === 0 && dz === 0) continue;
                            const nPos = pos.offset(dx, 0, dz);
                            if (!isInsideProperty(nPos.x, nPos.z, nPos.y) || nPos.z < 547) continue;
                            const nk = posKey(nPos);
                            if (trampledKeys.has(nk) || this.isSpotBlocked(nPos)) continue;
                            const nBlk = bot.blockAt(nPos);
                            const nAbv = bot.blockAt(nPos.offset(0, 1, 0));
                            if (!nBlk || (nBlk.name !== 'dirt' && nBlk.name !== 'grass_block' && nBlk.name !== 'coarse_dirt') || nAbv?.name !== 'air') continue;
                            let adjF = 0;
                            for (const [fx, fz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
                                if (bot.blockAt(nPos.offset(fx, 0, fz))?.name === 'farmland') adjF++;
                            }
                            if (adjF >= 2) trampledKeys.add(nk);
                        }
                    }
                }
                const bx = Math.floor(pos.x / 16) * 16 + 8;
                const bz = Math.floor(pos.z / 16) * 16 + 8;
                const bkey = `${bx},${bz}`;
                if (!patrolBuckets.has(bkey) && isInsideProperty(bx, bz)) {
                    patrolBuckets.set(bkey, [bx, pos.y + 1, bz]);
                }
            } else if (ALLOWED_CROPS.has(block.name)) {
                plotSummary[block.name] = (plotSummary[block.name] || 0) + 1;
                if (this.isMatureCrop(bot, block)) {
                    matureCrops.push({ name: block.name, pos: [pos.x, pos.y, pos.z] });
                    matureByType[block.name] = (matureByType[block.name] || 0) + 1;
                } else if (MATURE_AGE_MAP[block.name] !== undefined) {
                    const maxAge = MATURE_AGE_MAP[block.name];
                    const age = Number(block.metadata ?? 0);
                    immatureRemain += Math.max(0, 1 - age / Math.max(1, maxAge));
                    immatureCount++;
                }
            }
        }

        const homeVec = new Vec3(...PROPERTY_BOUNDS.home);
        const sortedBeds = sortByHomeDistance(beds);
        const sortedChests = sortByHomeDistance(chests);
        const sortedTables = sortByHomeDistance(craftingTables);
        const sortedFurnaces = sortByHomeDistance(furnaces);

        if (sortedBeds.length > 0) {
            this.state.property.beds = sortedBeds.slice(0, 10);
            const nearBed = sortedBeds.find((c) => homeVec.distanceTo(new Vec3(...c)) <= PERSONAL_HOME_RADIUS) || sortedBeds[0];
            this.state.property.personal_home.bed = nearBed;
        }
        if (sortedChests.length > 0) {
            this.state.property.chests = sortedChests.slice(0, 20);
            const nearChest = sortedChests.find((c) => homeVec.distanceTo(new Vec3(...c)) <= 16) || sortedChests[0];
            if (!this.state.property.personal_home.chest) {
                this.state.property.personal_home.chest = nearChest;
            }
        }
        if (sortedTables.length > 0) {
            this.state.property.crafting_tables = sortedTables.slice(0, 10);
            const nearTable = sortedTables.find((c) => homeVec.distanceTo(new Vec3(...c)) <= PERSONAL_HOME_RADIUS) || sortedTables[0];
            this.state.property.personal_home.crafting_table = nearTable;
        }
        if (sortedFurnaces.length > 0) {
            this.state.property.furnaces = sortedFurnaces.slice(0, 10);
            const nearFurnace = sortedFurnaces.find((c) => homeVec.distanceTo(new Vec3(...c)) <= PERSONAL_HOME_RADIUS) || sortedFurnaces[0];
            this.state.property.personal_home.furnace = nearFurnace;
        }

        this.state.property.farm_plots = plotSummary;
        if (patrolBuckets.size > 0) {
            this.state.property.patrol_points = Array.from(patrolBuckets.values()).slice(0, 12);
        }
        this.state.property.last_scan = new Date().toISOString();

        const etaMin = matureCrops.length > 0
            ? 'Ready now'
            : (immatureCount > 0 ? `~${Math.max(1, Math.round((immatureRemain / immatureCount) * 8))}m` : 'Growing');
        this.updateLiveMetrics(bot, {
            matureReady: matureCrops.length,
            matureByType,
            emptyFarmland: emptyFarmland.length,
            trampledSoil: trampledKeys.size,
            harvestEtaText: etaMin,
            mapPoints: {
                mature: matureCrops.slice(0, 160).map((c) => [c.pos[0], c.pos[1], c.pos[2], c.name]),
                empty: emptyFarmland.slice(0, 80).map((c) => [c[0], c[1], c[2]]),
            },
        });

        return {
            beds: sortedBeds,
            chests: sortedChests,
            craftingTables: sortedTables,
            furnaces: sortedFurnaces,
            matureCrops,
            matureByType,
            emptyFarmland,
            trampledSoil: trampledKeys.size,
            plotSummary,
        };
    }

    updateLiveMetrics(bot, radar = null) {
        if (!bot?.entity) return;
        const rawPos = bot.entity.position;
        const p = rawPos.floored();
        const inside = isInsideProperty(p.x, p.z);
        const counts = world.getInventoryCounts(bot);

        const nowMs = Date.now();
        if (this._lastPosSample && this._lastPosTime) {
            const dt = (nowMs - this._lastPosTime) / 1000;
            if (dt >= 0.3) {
                const dist = rawPos.distanceTo(this._lastPosSample);
                this.state.live.speed_bps = Number((dist / dt).toFixed(2));
            }
        }
        this._lastPosSample = rawPos.clone();
        this._lastPosTime = nowMs;

        this.state.live.online = true;
        this.state.live.is_sleeping = Boolean(bot.isSleeping);
        this.state.live.gamemode = bot.game?.gameMode || 'unknown';
        this.state.live.ping_ms = Math.max(0, Math.round(bot.player?.ping ?? 0));
        this.state.live.world_day = Math.floor((bot.time?.age ?? 0) / 24000) + 1;
        this.state.live.position = [p.x, p.y, p.z];
        this.state.live.yaw = Number((bot.entity.yaw ?? 0).toFixed(3));
        if (this.state.live.target_pos) {
            const tp = new Vec3(...this.state.live.target_pos);
            this.state.live.distance_to_target = Number(rawPos.distanceTo(tp).toFixed(1));
        } else {
            this.state.live.distance_to_target = null;
        }
        const trail = this.state.live.trail || [];
        const lastT = trail[trail.length - 1];
        const lastX = lastT?.[0];
        const lastZ = lastT ? (lastT.length >= 3 ? lastT[2] : lastT[1]) : undefined;
        if (!lastT || lastX !== p.x || lastZ !== p.z) {
            trail.push([p.x, p.y, p.z]);
            if (trail.length > 60) trail.shift();
            this.state.live.trail = trail;
        }
        this.state.live.inside_boundary = inside;
        this.state.live.time_of_day = ((bot.time?.timeOfDay ?? 0) % 24000 + 24000) % 24000;
        const isThunder = Boolean(bot.isRaining && (bot.thunderState ?? 0) > 0);
        this.state.live.weather = isThunder ? 'STORM' : (bot.isRaining ? 'RAIN' : 'CLEAR');
        this.state.live.cycle = this.isNightOrStorm(bot) ? 'NIGHT' : 'DAY';
        this.state.live.health = Math.round(bot.health ?? 20);
        this.state.live.hunger = Math.round(bot.food ?? 20);
        this.state.live.food_reserve = this.countInventoryFood(bot);
        this.state.live.seed_reserve = this.countInventorySeeds(bot);
        this.state.live.surplus_items = this.countSurplusItems(bot);
        this.state.live.inventory = counts;

        // Scan nearby hostile threats within 18 blocks
        const hostileNames = new Set(['zombie', 'skeleton', 'creeper', 'spider', 'cave_spider', 'witch', 'enderman', 'drowned', 'husk', 'stray', 'pillager', 'phantom']);
        const threats = [];
        for (const ent of Object.values(bot.entities || {})) {
            if (!ent?.position || ent === bot.entity) continue;
            const ename = String(ent.name || '').toLowerCase();
            if (!hostileNames.has(ename)) continue;
            const dist = rawPos.distanceTo(ent.position);
            if (dist <= 18) {
                threats.push({
                    name: ename,
                    pos: [Math.floor(ent.position.x), Math.floor(ent.position.y), Math.floor(ent.position.z)],
                    dist: Number(dist.toFixed(1)),
                });
            }
        }
        this.state.live.nearby_threats = threats.sort((a, b) => a.dist - b.dist).slice(0, 8);

        // Count loose ground item drops inside property for ClearLag rescue
        let droppedItems = 0;
        for (const ent of Object.values(bot.entities || {})) {
            if (!ent?.position || ent === bot.entity) continue;
            if ((ent.name === 'item' || ent.displayName === 'Item') && isInsideProperty(ent.position.x, ent.position.z)) {
                droppedItems++;
            }
        }
        this.state.live.dropped_items = droppedItems;

        // Calculate chest storage fill % from scanned chest_slots_map
        const slotEntries = Object.values(this.state.property.chest_slots_map || {});
        if (slotEntries.length > 0) {
            let usedSum = 0;
            let totalSum = 0;
            for (const se of slotEntries) {
                usedSum += se.used || 0;
                totalSum += se.total || 27;
            }
            this.state.live.storage_pct = totalSum > 0 ? Math.min(100, Math.round((usedSum / totalSum) * 100)) : 0;
        }

        if (!this._lastHistoryAt || nowMs - this._lastHistoryAt >= 20000) {
            this._lastHistoryAt = nowMs;
            this.state.history_series.push({
                t: new Date().toISOString(),
                h: this.state.stats.crops_harvested,
                r: this.state.stats.crops_replanted,
                s: this.state.stats.items_stored,
            });
            if (this.state.history_series.length > 40) {
                this.state.history_series.shift();
            }
        }

        if (radar) {
            this.state.live.mature_ready = radar.matureReady;
            this.state.live.mature_by_type = radar.matureByType;
            this.state.live.empty_farmland = radar.emptyFarmland;
            this.state.live.trampled_soil = radar.trampledSoil ?? 0;
            if (radar.harvestEtaText) this.state.live.harvest_eta_text = radar.harvestEtaText;
            if (radar.mapPoints) {
                this.state.live.map_points = radar.mapPoints;
            }
        }
        this.state.live.updated_at = new Date().toISOString();
        this.save();
    }

    refreshLiveRadar(bot) {
        if (!bot?.entity) return;
        if (Date.now() - this._lastQuickRadarAt < 8000) {
            this.updateLiveMetrics(bot);
            return;
        }
        this._lastQuickRadarAt = Date.now();
        this.scanProperty(bot, 48);
    }

    getPromptContext(bot) {
        if (!bot?.entity) return '';
        this.refreshLiveRadar(bot);
        const l = this.state.live;
        const ph = this.state.property.personal_home;
        const s = this.state.stats;
        const matureDesc = Object.keys(l.mature_by_type).length > 0
            ? JSON.stringify(l.mature_by_type)
            : 'none right now';

        const urgentStore = l.surplus_items >= 48 ? ' | URGENT: Store surplus in personal chest now (!storeFarmSurplus)!' : '';
        return [
            `[FARMER V8.0 LIVE RADAR & TELEMETRY]`,
            `Pos: (${l.position?.[0]}, ${l.position?.[1]}, ${l.position?.[2]}) | Gamemode: ${l.gamemode} | Inside Property (X:278..393, Z:547..606): ${l.inside_boundary ? 'YES' : 'NO - RETURN HOME NOW'}`,
            `Cycle: ${l.cycle} (time=${l.time_of_day}) | Health: ${l.health}/20 | Hunger: ${l.hunger}/20`,
            `Reserves: EdibleFood=${l.food_reserve}, PlantableSeeds=${l.seed_reserve}, SurplusToStore=${l.surplus_items}${urgentStore}`,
            `Farm Radar: MatureCropsReady=${l.mature_ready} (${matureDesc}) | EmptyFarmland=${l.empty_farmland}`,
            `Personal Home [384,121,557]: Bed=${JSON.stringify(ph.bed)}, Chest=${JSON.stringify(ph.chest)}, Table=${JSON.stringify(ph.crafting_table)}`,
            `Verified Stats: harvested=${s.crops_harvested}, replanted=${s.crops_replanted}, stored=${s.items_stored}, bread=${s.bread_crafted}, ate=${s.food_consumed}, slept=${s.nights_slept}, patrols=${s.patrols_completed}`,
        ].join('\n');
    }
}

export async function ensureInsideProperty(bot, brain) {
    const pos = bot.entity.position;
    if (isInsideProperty(pos.x, pos.z)) return true;
    brain.state.stats.recovery_attempts++;
    brain.addBrainEvent('recovery', `Outside boundary at (${Math.floor(pos.x)}, ${Math.floor(pos.z)}), returning home.`);
    brain.save();
    const [hx, hy, hz] = PROPERTY_BOUNDS.home;
    skills.log(bot, `Outside property boundary at (${Math.floor(pos.x)}, ${Math.floor(pos.z)}). Returning home to (${hx}, ${hy}, ${hz}).`);
    return await skills.goToPosition(bot, hx + 0.5, hy, hz + 0.5, 2);
}

export async function harvestMatureCrops(bot, brain, maxCount = 8) {
    await ensureInsideProperty(bot, brain);
    const scan = brain.scanProperty(bot, 48);
    let targets = scan.matureCrops.filter((c) => !brain.isSpotBlocked(new Vec3(...c.pos)));
    if (targets.length === 0 && scan.matureCrops.length > 0) {
        brain.state.lessons.blocked_spots = {};
        targets = scan.matureCrops;
    }
    if (targets.length === 0) {
        skills.log(bot, `No mature crops ready right now inside property. Total plots: ${JSON.stringify(scan.plotSummary)}.`);
        return 0;
    }

    // Greedy nearest-neighbor chaining across crops (prioritizing field crops before sugar_cane)
    const remaining = [...targets];
    const ordered = [];
    let cursor = bot.entity.position.clone();
    while (remaining.length > 0 && ordered.length < maxCount) {
        let bestIdx = 0;
        let bestScore = Infinity;
        for (let i = 0; i < remaining.length; i++) {
            const t = remaining[i];
            const tierPenalty = MATURE_AGE_CROPS.has(t.name) ? 0 : 1000;
            const score = tierPenalty + cursor.distanceTo(new Vec3(...t.pos));
            if (score < bestScore) {
                bestScore = score;
                bestIdx = i;
            }
        }
        const [picked] = remaining.splice(bestIdx, 1);
        ordered.push(picked);
        cursor = new Vec3(...picked.pos);
    }

    let harvested = 0;
    let replanted = 0;
    let consecutiveFailures = 0;
    let lastPlotCheckPos = null;
    const harvestDeadline = Date.now() + 42000;

    for (const target of ordered) {
        if (bot.interrupt_code || Date.now() > harvestDeadline) break;
        if (bot.inventory.emptySlotCount() <= 2) {
            brain.addBrainEvent('thought', 'Pocket nearly full (<=2 empty slots), heading to chest before harvesting more.');
            break;
        }
        const pos = new Vec3(...target.pos);
        if (!isInsideProperty(pos.x, pos.z, pos.y)) continue;

        // Plot-First Rule: on entering any new plot sector, repair any trampled dirt there before harvesting
        if (!lastPlotCheckPos || pos.distanceTo(lastPlotCheckPos) >= 9) {
            lastPlotCheckPos = pos.clone();
            await repairNearbyPlotSoil(bot, brain, pos.offset(0, -1, 0), 6, 5);
        }

        // Never jump if farmland is adjacent (prevents trampling irrigated crops into dirt)
        if (bot.entity.isInWater && !bot.findBlock({ matching: (b) => b?.name === 'farmland', maxDistance: 2 })) {
            bot.setControlState('jump', true);
            setTimeout(() => { try { bot.setControlState('jump', false); } catch {} }, 260);
        }
        brain.setActiveTarget('harvestMatureCrops', pos, `Harvesting ${target.name} (${pos.x}, ${pos.y}, ${pos.z})`);
        const currentDist = bot.entity.position.distanceTo(pos.offset(0.5, 0.5, 0.5));
        if (currentDist > 3.7) {
            const standY = target.name === 'sugar_cane' ? Math.max(PROPERTY_BOUNDS.minY, pos.y - 1) : pos.y;
            const closeness = target.name === 'sugar_cane' ? 3.2 : 3.2;
            const reached = await skills.goToPosition(bot, pos.x + 0.5, standY, pos.z + 0.5, closeness);
            if (!reached) {
                brain.recordFailure('harvestMatureCrops', `Could not reach ${target.name} at ${pos}`, pos);
                brain.state.stats.recovery_attempts++;
                consecutiveFailures++;
                if (consecutiveFailures >= 2) break;
                continue;
            }
        }
        consecutiveFailures = 0;

        const block = bot.blockAt(pos);
        if (!block || !brain.isMatureCrop(bot, block)) continue;
        const cropName = block.name;
        let brokenCount = 1;
        if (cropName === 'sugar_cane' || cropName === 'bamboo') {
            for (let dy = 1; dy <= 3; dy++) {
                if (bot.blockAt(pos.offset(0, dy, 0))?.name === cropName) brokenCount++;
                else break;
            }
        }
        try {
            await bot.lookAt(pos.offset(0.5, 0.5, 0.5), true);
            if (cropName === 'sweet_berry_bush') {
                await bot.activateBlock(block);
            } else {
                await bot.dig(block);
            }
            harvested += brokenCount;
            brain.state.stats.crops_harvested += brokenCount;
            brain.state.stats.harvested_by_type ??= {};
            brain.state.stats.harvested_by_type[cropName] = (brain.state.stats.harvested_by_type[cropName] || 0) + brokenCount;

            // Short settle wait; batch pickup every 5 crops unless needed right now for replant
            await new Promise((r) => setTimeout(r, 120));
            const seedName = CROP_TO_SEED[cropName];
            if (seedName) {
                brain.state.property.plot_crops ??= {};
                brain.state.property.plot_crops[`${pos.x},${pos.z}`] = seedName;
                let seedItem = bot.inventory.items().find((i) => i.name === seedName) ||
                               bot.inventory.items().find((i) => PLANTABLE_SEEDS.has(i.name));
                if (!seedItem) {
                    await skills.pickupNearbyItems(bot);
                    seedItem = bot.inventory.items().find((i) => i.name === seedName) ||
                               bot.inventory.items().find((i) => PLANTABLE_SEEDS.has(i.name));
                }
                const soil = bot.blockAt(pos.offset(0, -1, 0));
                const spot = bot.blockAt(pos);
                if (soil?.name === 'farmland' && spot?.name === 'air' && seedItem) {
                    try {
                        await bot.equip(seedItem, 'hand');
                        await bot.placeBlock(soil, new Vec3(0, 1, 0));
                        for (let w = 0; w < 4; w++) {
                            await new Promise((r) => setTimeout(r, 80));
                            const plantedBlk = bot.blockAt(pos);
                            if (plantedBlk && plantedBlk.name !== 'air') {
                                replanted++;
                                brain.state.stats.crops_replanted++;
                                break;
                            }
                        }
                    } catch { /* replantFarm will handle any missed spots */ }
                }
            }
            if (harvested % 5 === 0) {
                await skills.pickupNearbyItems(bot);
            }
        } catch (err) {
            brain.recordFailure('harvestMatureCrops', err.message, pos);
        }
    }

    if (harvested > 0) {
        await skills.pickupNearbyItems(bot, 6);
        brain.recordSuccess('harvestMatureCrops', `Harvested ${harvested} mature crops & instant-replanted ${replanted}`);
        brain._skipHarvestUntil = 0;
    } else {
        // Move to another farm sector before trying harvest again
        brain._skipHarvestUntil = Date.now() + 8000;
    }
    if ((brain.countSurplusItems(bot) >= 100 || bot.inventory.emptySlotCount() <= 2) && !bot.interrupt_code) {
        await storeSurplusInChest(bot, brain);
    }
    brain.scanProperty(bot, 48);
    skills.log(bot, `Harvested ${harvested} mature crops and instant-replanted ${replanted} inside property.`);
    return harvested;
}

export async function replantFarm(bot, brain, maxCount = 12) {
    await ensureInsideProperty(bot, brain);
    const scan = brain.scanProperty(bot, 48);
    const candidates = scan.emptyFarmland
        .map((coords) => new Vec3(...coords))
        .filter((pos) => isInsideProperty(pos.x, pos.z) && !brain.isSpotBlocked(pos));

    if (candidates.length === 0) {
        skills.log(bot, `All farmland inside property is already planted.`);
        return 0;
    }

    const remaining = [...candidates];
    const ordered = [];
    let cursor = bot.entity.position.clone();
    while (remaining.length > 0 && ordered.length < maxCount) {
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < remaining.length; i++) {
            const d = cursor.distanceTo(remaining[i]);
            if (d < bestDist) { bestDist = d; bestIdx = i; }
        }
        const [picked] = remaining.splice(bestIdx, 1);
        ordered.push(picked);
        cursor = picked;
    }

    let planted = 0;
    let consecutiveFailures = 0;
    let lastPlotCheckPos = null;
    for (const farmPos of ordered) {
        if (bot.interrupt_code) break;
        if (!lastPlotCheckPos || farmPos.distanceTo(lastPlotCheckPos) >= 9) {
            lastPlotCheckPos = farmPos.clone();
            await repairNearbyPlotSoil(bot, brain, farmPos, 6, 5);
        }
        // #4 Plot-Crop Purity Guard: check plot memory, then 3x3 neighboring crops on same plot before picking seed
        let preferredSeed = brain.state.property.plot_crops?.[`${farmPos.x},${farmPos.z}`];
        if (!preferredSeed) {
            for (let dx = -1; dx <= 1 && !preferredSeed; dx++) {
                for (let dz = -1; dz <= 1; dz++) {
                    if (dx === 0 && dz === 0) continue;
                    const nb = bot.blockAt(farmPos.offset(dx, 1, dz));
                    if (nb && CROP_TO_SEED[nb.name]) { preferredSeed = CROP_TO_SEED[nb.name]; break; }
                }
            }
        }
        const seedItem = (preferredSeed && bot.inventory.items().find((i) => i.name === preferredSeed)) ||
                         bot.inventory.items().find((i) => PLANTABLE_SEEDS.has(i.name));
        if (!seedItem) {
            skills.log(bot, `Out of plantable seeds in inventory (${planted} replanted so far).`);
            break;
        }
        if (bot.entity.position.distanceTo(farmPos.offset(0.5, 1, 0.5)) > 3.7) {
            const reached = await skills.goToPosition(bot, farmPos.x + 0.5, farmPos.y + 1, farmPos.z + 0.5, 3);
            if (!reached) {
                brain.recordFailure('replantFarm', `Could not reach farmland at ${farmPos}`, farmPos);
                consecutiveFailures++;
                if (consecutiveFailures >= 3) break;
                continue;
            }
        }
        consecutiveFailures = 0;
        const farmland = bot.blockAt(farmPos);
        const above = bot.blockAt(farmPos.offset(0, 1, 0));
        if (!farmland || farmland.name !== 'farmland' || !above || above.name !== 'air') continue;

        try {
            await bot.lookAt(farmPos.offset(0.5, 1, 0.5), true);
            await bot.equip(seedItem, 'hand');
            await bot.placeBlock(farmland, new Vec3(0, 1, 0));
            for (let w = 0; w < 4; w++) {
                await new Promise((r) => setTimeout(r, 80));
                const abNow = bot.blockAt(farmPos.offset(0, 1, 0));
                if (abNow && abNow.name !== 'air') {
                    planted++;
                    brain.state.stats.crops_replanted++;
                    brain.state.property.plot_crops ??= {};
                    brain.state.property.plot_crops[`${farmPos.x},${farmPos.z}`] = seedItem.name;
                    break;
                }
            }
        } catch (err) {
            brain.recordFailure('replantFarm', err.message, farmPos);
        }
    }

    if (planted > 0) {
        brain.recordSuccess('replantFarm', `Replanted ${planted} empty farmland plots`);
        brain._skipReplantUntil = 0;
    } else {
        brain._skipReplantUntil = Date.now() + 25000;
    }
    brain.scanProperty(bot, 48);
    skills.log(bot, `Replanted ${planted} crops on empty farmland.`);
    return planted;
}

async function findBestCookBlock(bot, brain, forFood = true) {
    const order = forFood ? ['smoker', 'furnace'] : ['furnace', 'blast_furnace'];
    for (const blockName of order) {
        if (blockName === 'furnace') {
            const fc = brain.state.property.personal_home.furnace || brain.state.property.furnaces?.[0];
            const fb = fc ? bot.blockAt(new Vec3(...fc)) : null;
            if (fb && fb.name === 'furnace') return fb;
        }
        const found = bot.findBlock({
            matching: (b) => b?.name === blockName && (!b.position || isInsideProperty(b.position.x, b.position.z)),
            maxDistance: 36,
        });
        if (found) return found;
    }
    return null;
}

export async function craftFoodIfNeeded(bot, brain) {
    await ensureInsideProperty(bot, brain);
    let counts = world.getInventoryCounts(bot);
    const wheatCount = counts['wheat'] || 0;
    if (wheatCount >= 3) {
        const craftTimes = Math.min(4, Math.floor(wheatCount / 3));
        const ok = await craftAtHomeTable(bot, brain, 'bread', craftTimes);
        if (ok) {
            brain.state.stats.bread_crafted += craftTimes;
            brain.recordSuccess('craftFoodIfNeeded', `Crafted ${craftTimes} bread from wheat`);
            brain.updateLiveMetrics(bot);
            return true;
        }
    }

    // Wood-to-Charcoal fuel loop: turn surplus logs into efficient charcoal when coal/charcoal run low
    counts = world.getInventoryCounts(bot);
    const fuelTotal = (counts['coal'] || 0) + (counts['charcoal'] || 0) + (counts['dried_kelp_block'] || 0);
    const surplusLogEntry = Object.entries(counts).find(([k, v]) => Object.prototype.hasOwnProperty.call(LOG_TO_SAPLING, k) && v >= 4);
    if (fuelTotal < 4 && surplusLogEntry) {
        const furnaceBlk = await findBestCookBlock(bot, brain, false);
        if (furnaceBlk) {
            brain.setActiveTarget('farmerCraftFood', furnaceBlk.position, `Converting 2 ${surplusLogEntry[0]} into charcoal`);
            await goToSmart(bot, furnaceBlk.position, 2.8);
            const okCharcoal = await skills.smeltItem(bot, surplusLogEntry[0], 2, furnaceBlk);
            if (okCharcoal) {
                brain.state.stats.charcoal_made = (brain.state.stats.charcoal_made || 0) + 2;
                brain.recordSuccess('craftFoodIfNeeded', `Made 2 charcoal from ${surplusLogEntry[0]}`);
            }
        }
    }

    // #2 Full Farm Bakery: pumpkin_pie (sugar + pumpkin + egg) and cookie (wheat + cocoa_beans)
    counts = world.getInventoryCounts(bot);
    if ((counts['pumpkin'] || 0) >= 1 && ((counts['egg'] || 0) >= 1) && ((counts['sugar'] || 0) >= 1 || (counts['sugar_cane'] || 0) >= 1)) {
        if ((counts['sugar'] || 0) < 1 && (counts['sugar_cane'] || 0) >= 1) await craftAtHomeTable(bot, brain, 'sugar', 1);
        if (await craftAtHomeTable(bot, brain, 'pumpkin_pie', 1)) {
            brain.state.stats.bakery_crafted = (brain.state.stats.bakery_crafted || 0) + 1;
            brain.recordSuccess('craftFoodIfNeeded', 'Baked pumpkin_pie from pumpkin + egg + sugar');
            brain.updateLiveMetrics(bot);
            return true;
        }
    }
    if ((counts['wheat'] || 0) >= 2 && (counts['cocoa_beans'] || 0) >= 1) {
        if (await craftAtHomeTable(bot, brain, 'cookie', 1)) {
            brain.state.stats.bakery_crafted = (brain.state.stats.bakery_crafted || 0) + 1;
            brain.recordSuccess('craftFoodIfNeeded', 'Crafted cookies from wheat + cocoa_beans');
            brain.updateLiveMetrics(bot);
            return true;
        }
    }

    // #3 Dried Kelp Super-Fuel (1 block smelts 20 items): harvest tall kelp if nearby, cook in smoker/furnace -> dried_kelp_block
    counts = world.getInventoryCounts(bot);
    if ((counts['kelp'] || 0) < 9) {
        const kelpBlocks = bot.findBlocks({
            matching: (b) => b?.name === 'kelp' || b?.name === 'kelp_plant',
            maxDistance: 28,
            count: 24,
        });
        for (const kp of kelpBlocks.slice(0, 6)) {
            if (!isInsideProperty(kp.x, kp.z)) continue;
            const belowK = bot.blockAt(kp.offset(0, -1, 0));
            const kBlk = bot.blockAt(kp);
            if (kBlk && (belowK?.name === 'kelp' || belowK?.name === 'kelp_plant')) {
                if (await goToSmart(bot, kp, 3.5)) {
                    try { await bot.dig(kBlk); } catch {}
                }
            }
        }
        await skills.pickupNearbyItems(bot, 6);
        counts = world.getInventoryCounts(bot);
    }
    if ((counts['kelp'] || 0) >= 9 && ((counts['coal'] || 0) + (counts['charcoal'] || 0) + (counts['dried_kelp_block'] || 0)) >= 1) {
        const fBlk = await findBestCookBlock(bot, brain, true);
        if (fBlk) {
            await goToSmart(bot, fBlk.position, 2.8);
            if (await skills.smeltItem(bot, 'kelp', 9, fBlk)) {
                if (await craftAtHomeTable(bot, brain, 'dried_kelp_block', 1)) {
                    brain.state.stats.kelp_blocks_made = (brain.state.stats.kelp_blocks_made || 0) + 1;
                    brain.recordSuccess('craftFoodIfNeeded', `Crafted dried_kelp_block super-fuel via ${fBlk.name}`);
                }
            }
        }
    }

    // Smart Kitchen: Prefer Smoker (2x speed) over Furnace for raw meats, fish, and baked potatoes
    counts = world.getInventoryCounts(bot);
    const hasFuel = (counts['coal'] || 0) > 0 || (counts['charcoal'] || 0) > 0 || (counts['dried_kelp_block'] || 0) > 0 ||
        Object.keys(counts).some((k) => (k.endsWith('_log') || k.endsWith('_planks')) && counts[k] >= 2);
    const rawCookables = ['beef', 'porkchop', 'mutton', 'chicken', 'cod', 'salmon', 'potato'];
    const cookTarget = rawCookables.find((nm) => (counts[nm] || 0) >= 2);
    if (cookTarget && hasFuel) {
        const cookBlk = await findBestCookBlock(bot, brain, true);
        if (cookBlk) {
            const cookNum = Math.min(4, counts[cookTarget]);
            brain.setActiveTarget('farmerCraftFood', cookBlk.position, `Cooking ${cookNum} ${cookTarget} in ${cookBlk.name}`);
            await goToSmart(bot, cookBlk.position, 2.8);
            const smelted = await skills.smeltItem(bot, cookTarget, cookNum, cookBlk);
            if (smelted) {
                if (cookTarget === 'potato') {
                    brain.state.stats.potatoes_baked = (brain.state.stats.potatoes_baked || 0) + cookNum;
                } else {
                    brain.state.stats.meats_cooked = (brain.state.stats.meats_cooked || 0) + cookNum;
                }
                brain.recordSuccess('craftFoodIfNeeded', `Cooked ${cookNum} ${cookTarget} in ${cookBlk.name}`);
                brain.updateLiveMetrics(bot);
                return true;
            }
        }
    }

    skills.log(bot, `Need >= 3 wheat or >= 2 raw food with fuel to cook food (wheat=${wheatCount}, potato=${counts['potato'] || 0}).`);
    return false;
}

async function goToSmart(bot, targetVec, closeness = 2.2) {
    const me = bot.entity.position;
    if (me.distanceTo(targetVec) > 36) {
        const midX = Math.max(PROPERTY_BOUNDS.minX + 2, Math.min(PROPERTY_BOUNDS.maxX - 2, Math.round((me.x + targetVec.x) / 2)));
        const midZ = Math.max(PROPERTY_BOUNDS.minZ + 2, Math.min(PROPERTY_BOUNDS.maxZ - 2, 552));
        await skills.goToPosition(bot, midX + 0.5, 121, midZ + 0.5, 4);
    }
    const ok = await skills.goToPosition(bot, targetVec.x + 0.5, targetVec.y, targetVec.z + 0.5, closeness);
    // Climb out immediately if bot stepped into a 1-block water hole or pit
    if (bot.entity?.position && bot.entity.position.y < 120) {
        try {
            bot.setControlState('jump', true);
            bot.setControlState('forward', true);
            await new Promise((r) => setTimeout(r, 650));
        } finally {
            bot.clearControlStates();
        }
    }
    return ok;
}

export async function storeSurplusInChest(bot, brain) {
    await ensureInsideProperty(bot, brain);
    const scan = brain.scanProperty(bot, 48);
    const candidateChests = [];
    if (brain.state.property.personal_home.chest) candidateChests.push(brain.state.property.personal_home.chest);
    for (const c of (scan.chests.length > 0 ? scan.chests : brain.state.property.chests)) {
        if (isInsideProperty(c[0], c[2]) && !candidateChests.some((x) => x[0] === c[0] && x[1] === c[1] && x[2] === c[2])) {
            candidateChests.push(c);
        }
    }

    if (candidateChests.length === 0) {
        skills.log(bot, `No chest found inside personal home (384, 121, 557).`);
        return 0;
    }

    const reserve = {
        bread: 12,
        baked_potato: 12,
        wheat: 8,
        wheat_seeds: 32,
        carrot: 16,
        potato: 16,
        beetroot_seeds: 16,
        bone_meal: 16,
        coal: 8,
        charcoal: 8,
        dried_kelp_block: 4,
        white_wool: 6,
        oak_sapling: 8,
        birch_sapling: 8,
        spruce_sapling: 8,
        cherry_sapling: 8,
    };
    let counts = world.getInventoryCounts(bot);

    // #1 Chest 9x Space Compression when storage >= 75% or carrying high stack counts
    const needCompress = (brain.state.live.storage_pct ?? 0) >= 75 ||
        (counts['wheat'] || 0) >= 36 || (counts['melon_slice'] || 0) >= 18 ||
        (counts['emerald'] || 0) >= 18 || (counts['bone_meal'] || 0) >= 36;
    if (needCompress) {
        const compressPlans = [
            ['hay_block', 'wheat', 8, 9],
            ['melon', 'melon_slice', 0, 9],
            ['emerald_block', 'emerald', 0, 9],
            ['bone_block', 'bone_meal', 16, 9],
        ];
        for (const [outBlk, inItem, keepAmt, ratio] of compressPlans) {
            const avail = (counts[inItem] || 0) - keepAmt;
            const n = Math.floor(avail / ratio);
            if (n >= 1) {
                const okC = await craftAtHomeTable(bot, brain, outBlk, Math.min(8, n));
                if (okC) {
                    brain.state.stats.blocks_compressed = (brain.state.stats.blocks_compressed || 0) + Math.min(8, n);
                }
            }
        }
        counts = world.getInventoryCounts(bot);
    }
    // #2 All-Seed Composter Recycling into bone_meal (RTT-spaced clicks + pickup output)
    const compostTargets = [
        ['wheat_seeds', 96],
        ['beetroot_seeds', 48],
        ['melon_seeds', 32],
        ['pumpkin_seeds', 32],
        ['oak_sapling', 24],
    ];
    const compostPick = compostTargets.find(([nm, minAmt]) => (counts[nm] || 0) > minAmt);
    if (compostPick) {
        const composterPos = bot.findBlock({
            matching: (b) => b?.name === 'composter' && (!b.position || isInsideProperty(b.position.x, b.position.z)),
            maxDistance: 36,
        });
        if (composterPos && await goToSmart(bot, composterPos.position, 2.5)) {
            const cItem = bot.inventory.items().find((i) => i.name === compostPick[0]);
            if (cItem) {
                try {
                    await bot.equip(cItem, 'hand');
                    for (let k = 0; k < 12; k++) {
                        await bot.activateBlock(composterPos);
                        await new Promise((r) => setTimeout(r, 110));
                    }
                    await new Promise((r) => setTimeout(r, 250));
                    await bot.activateBlock(composterPos); // Harvest bone_meal if level 8 full
                    await skills.pickupNearbyItems(bot, 4);
                } catch {}
            }
        }
    }

    const depositTypes = [
        'wheat', 'hay_block', 'sugar_cane', 'bamboo', 'melon_slice', 'melon', 'pumpkin', 'beetroot', 'sweet_berries',
        'wheat_seeds', 'carrot', 'potato', 'beetroot_seeds', 'melon_seeds', 'pumpkin_seeds', 'bread', 'baked_potato', 'pumpkin_pie', 'cookie',
        'cooked_beef', 'cooked_porkchop', 'cooked_mutton', 'cooked_chicken', 'cod', 'salmon', 'tropical_fish', 'pufferfish',
        'poisonous_potato', 'mutton', 'chicken', 'feather', 'white_wool', 'black_wool', 'gray_wool', 'light_gray_wool', 'brown_wool',
        'brown_egg', 'blue_egg', 'egg', 'dirt', 'rotten_flesh', 'bone', 'string', 'arrow',
        'porkchop', 'beef', 'leather', 'rabbit_hide', 'rabbit_foot', 'bone_meal', 'bone_block',
        'oak_log', 'birch_log', 'spruce_log', 'jungle_log', 'acacia_log', 'dark_oak_log', 'cherry_log', 'mangrove_log', 'pale_oak_log',
        'oak_sapling', 'birch_sapling', 'spruce_sapling', 'jungle_sapling', 'acacia_sapling', 'dark_oak_sapling', 'cherry_sapling',
        'apple', 'stick', 'milk_bucket', 'charcoal', 'dried_kelp_block', 'dried_kelp', 'emerald', 'emerald_block', 'name_tag', 'saddle', 'enchanted_book',
    ];

    brain._fullChests ??= {};
    brain.state.property.home_chests_map ??= {};
    let totalStored = 0;
    let lastChestPos = null;
    let reachableAttempted = false;

    // #4 Hopper Input Chest Awareness + Smart Chest Category Sorting + Double-Chest Dedup
    const dedupedCandidates = [];
    for (const c of candidateChests) {
        if (dedupedCandidates.some((x) => x[1] === c[1] && Math.abs(x[0] - c[0]) + Math.abs(x[2] - c[2]) === 1)) continue;
        dedupedCandidates.push(c);
    }
    const invCountsStart = world.getInventoryCounts(bot);
    const pendingItems = depositTypes.filter((t) => (invCountsStart[t] || 0) > (reserve[t] || 0));
    const scoredChests = dedupedCandidates.slice(0, 14).map((coords) => {
        const key = `${Math.floor(coords[0])},${Math.floor(coords[1])},${Math.floor(coords[2])}`;
        const cached = brain.state.property.home_chests_map[key] || {};
        const cachedKeys = Object.keys(cached);
        let matchScore = cachedKeys.length === 0 ? 5 : 0;
        const cVec = new Vec3(...coords);
        const belowBlk = bot.blockAt(cVec.offset(0, -1, 0));
        const hasHopper = belowBlk?.name === 'hopper' || [[1,0],[-1,0],[0,1],[0,-1]].some(([dx, dz]) => bot.blockAt(cVec.offset(dx, 0, dz))?.name === 'hopper');
        if (hasHopper) matchScore += 120; // Express Drop Vault
        for (const itemName of pendingItems) {
            if ((cached[itemName] || 0) > 0) matchScore += 50;
            const cat = getItemCategory(itemName);
            if (cachedKeys.some((ck) => getItemCategory(ck) === cat)) matchScore += 15;
        }
        return { coords, key, matchScore };
    }).sort((a, b) => b.matchScore - a.matchScore);

    for (const entry of scoredChests) {
        const coords = entry.coords;
        if (bot.interrupt_code) break;
        const pos = new Vec3(...coords);
        if (brain.isSpotBlocked(pos)) continue;
        const fullUntil = brain._fullChests[posKey(pos)] || 0;
        if (Date.now() < fullUntil) continue;

        brain.setActiveTarget('storeFarmSurplus', pos, `Sorting into Chest (${pos.x}, ${pos.y}, ${pos.z})`);
        const reached = await goToSmart(bot, pos, 2.5);
        const blk = bot.blockAt(pos);
        if (!reached || !blk) {
            brain._chestReachFails ??= {};
            brain._chestReachFails[entry.key] = (brain._chestReachFails[entry.key] || 0) + 1;
            if (brain._chestReachFails[entry.key] >= 2) {
                brain._fullChests[posKey(pos)] = Date.now() + 900000;
            }
            brain.recordFailure('storeSurplusInChest', `Could not reach chest at ${pos}`, pos);
            continue;
        }
        if (brain._chestReachFails) brain._chestReachFails[entry.key] = 0;
        // Skip chests blocked by solid block directly above (e.g., decorative chest under log)
        const aboveBlk = bot.blockAt(pos.offset(0, 1, 0));
        if (blk.name !== 'barrel' && aboveBlk && aboveBlk.boundingBox === 'block' && !aboveBlk.name.includes('chest') && !aboveBlk.name.includes('slab') && !aboveBlk.name.includes('stairs') && !aboveBlk.name.includes('glass')) {
            brain._fullChests[posKey(pos)] = Date.now() + 600000;
            continue;
        }
        reachableAttempted = true;
        lastChestPos = pos;

        const counts = world.getInventoryCounts(bot);
        const chestKnown = brain.state.property.home_chests_map[entry.key] || {};
        // Order items so items matching this chest's category/existing stack are deposited first
        const orderedTypes = [...depositTypes].sort((a, b) => {
            const sa = (chestKnown[a] ? 2 : 0) + (Object.keys(chestKnown).some((ck) => getItemCategory(ck) === getItemCategory(a)) ? 1 : 0);
            const sb = (chestKnown[b] ? 2 : 0) + (Object.keys(chestKnown).some((ck) => getItemCategory(ck) === getItemCategory(b)) ? 1 : 0);
            return sb - sa;
        });

        let attemptedHere = 0;
        let storedHere = 0;
        for (const itemName of orderedTypes) {
            if (bot.interrupt_code) break;
            const have = counts[itemName] || 0;
            const keep = reserve[itemName] || 0;
            const toStore = have - keep;
            if (toStore > 0) {
                attemptedHere += toStore;
                const ok = await skills.putInChest(bot, itemName, toStore, blk);
                if (ok) {
                    storedHere += toStore;
                    totalStored += toStore;
                    brain.state.stats.items_stored += toStore;
                }
            }
        }

        try {
            const chest = await bot.openContainer(blk);
            const contents = {};
            for (const item of chest.containerItems()) {
                contents[item.name] = (contents[item.name] || 0) + item.count;
            }
            const usedSlots = chest.containerItems().length;
            const totalSlots = Math.max(27, chest.inventoryStart || 27);
            chest.close();
            brain.state.property.home_chests_map[entry.key] = contents;
            brain.state.property.chest_slots_map ??= {};
            brain.state.property.chest_slots_map[entry.key] = { used: usedSlots, total: totalSlots };
            brain.state.property.chest_contents = contents;
        } catch { /* ignore if chest inspection fails */ }

        if (storedHere > 0) {
            if (brain.countSurplusItems(bot) < 24) break;
        } else if (attemptedHere > 0) {
            brain._fullChests[posKey(pos)] = Date.now() + 90000;
            brain.addBrainEvent('thought', `Chest at ${pos} appears full; trying backup compound chest.`);
        } else {
            break;
        }
    }

    if (!reachableAttempted) {
        brain._skipChestUntil = Date.now() + 20000;
        skills.log(bot, `Could not reach a chest right now; retrying later.`);
        return 0;
    }

    if (totalStored > 0) {
        brain.recordSuccess('storeSurplusInChest', `Stored ${totalStored} surplus items in chest at ${lastChestPos}`);
    } else if ((brain.state.live.storage_pct ?? 0) >= 88 && brain.countSurplusItems(bot) >= 24) {
        // Chest Auto-Craft & Place Expansion when all home chests are nearly full (>= 88%)
        const expPos = await craftAndPlaceBackupChest(bot, brain);
        if (expPos) {
            const expBlk = bot.blockAt(expPos);
            if (expBlk) {
                let extraStored = 0;
                const cNow = world.getInventoryCounts(bot);
                for (const itemName of depositTypes) {
                    const toStore = (cNow[itemName] || 0) - (reserve[itemName] || 0);
                    if (toStore > 0 && await skills.putInChest(bot, itemName, toStore, expBlk)) {
                        extraStored += toStore;
                        totalStored += toStore;
                        brain.state.stats.items_stored += toStore;
                    }
                }
                if (extraStored > 0) {
                    brain.recordSuccess('storeSurplusInChest', `Auto-built backup chest at (${expPos.x}, ${expPos.y}, ${expPos.z}) & stored ${extraStored} items`);
                }
            }
        }
    } else {
        brain._skipChestUntil = Date.now() + 15000;
        skills.log(bot, `No surplus items above reserve or chests full.`);
    }
    brain.updateLiveMetrics(bot);
    return totalStored;
}

async function craftAndPlaceBackupChest(bot, brain) {
    let chestItem = bot.inventory.items().find((i) => i.name === 'chest');
    if (!chestItem) {
        const logItem = bot.inventory.items().find((i) => Object.prototype.hasOwnProperty.call(LOG_TO_SAPLING, i.name));
        if (logItem) {
            await craftAtHomeTable(bot, brain, logItem.name.replace('_log', '_planks'), Math.min(2, logItem.count));
        }
        const plankCount = bot.inventory.items().filter((i) => i.name.endsWith('_planks')).reduce((s, i) => s + i.count, 0);
        if (plankCount >= 8) {
            await craftAtHomeTable(bot, brain, 'chest', 1);
            chestItem = bot.inventory.items().find((i) => i.name === 'chest');
        }
    }
    if (!chestItem) return null;

    // Find safe floor spot beside existing home compound chests [X:382..388, Y:121, Z:554..560]
    for (let x = 382; x <= 388; x++) {
        for (let z = 554; z <= 560; z++) {
            const sp = new Vec3(x, 121, z);
            const floor = bot.blockAt(sp.offset(0, -1, 0));
            const blk = bot.blockAt(sp);
            const abv = bot.blockAt(sp.offset(0, 1, 0));
            if (!floor || floor.boundingBox !== 'block' || blk?.name !== 'air' || abv?.name !== 'air') continue;
            if (Math.floor(bot.entity.position.x) === x && Math.floor(bot.entity.position.z) === z) continue;
            // Do not block doors or personal bed
            let nearDoor = false;
            for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
                const nb = bot.blockAt(sp.offset(dx, 0, dz));
                if (nb && (nb.name.endsWith('_door') || nb.name.includes('bed'))) { nearDoor = true; break; }
            }
            if (nearDoor) continue;
            if (await goToSmart(bot, sp, 2.5)) {
                try {
                    await bot.equip(chestItem, 'hand');
                    await bot.placeBlock(floor, new Vec3(0, 1, 0));
                    await new Promise((r) => setTimeout(r, 250));
                    if (bot.blockAt(sp)?.name === 'chest') {
                        brain.state.property.chests.push([x, 121, z]);
                        brain.state.stats.chests_crafted = (brain.state.stats.chests_crafted || 0) + 1;
                        return sp;
                    }
                } catch {}
            }
        }
    }
    return null;
}

export async function restockFromVault(bot, brain) {
    await ensureInsideProperty(bot, brain);
    const chestCoords = brain.state.property.personal_home.chest || brain.state.property.chests?.[0];
    if (!chestCoords) {
        brain._skipRestockUntil = Date.now() + 30000;
        return 0;
    }
    const pos = new Vec3(...chestCoords);
    brain.setActiveTarget('restockFromVault', pos, `Restocking Seeds/Food (${pos.x}, ${pos.y}, ${pos.z})`);
    const reached = await goToSmart(bot, pos, 2.5);
    const blk = bot.blockAt(pos);
    if (!reached || !blk) {
        brain._skipRestockUntil = Date.now() + 30000;
        return 0;
    }
    const counts = world.getInventoryCounts(bot);
    let taken = 0;
    const desired = [
        ['carrot', Math.max(0, 16 - (counts.carrot || 0))],
        ['potato', Math.max(0, 16 - (counts.potato || 0))],
        ['wheat_seeds', Math.max(0, 24 - (counts.wheat_seeds || 0))],
        ['bread', Math.max(0, 8 - (counts.bread || 0))],
        ['baked_potato', Math.max(0, 8 - (counts.baked_potato || 0))],
    ];
    for (const [itemName, qty] of desired) {
        if (qty <= 0 || bot.interrupt_code) continue;
        const ok = await skills.takeFromChest(bot, itemName, qty, blk);
        if (ok) taken += qty;
    }
    try {
        const chest = await bot.openContainer(blk);
        const contents = {};
        for (const item of chest.containerItems()) {
            contents[item.name] = (contents[item.name] || 0) + item.count;
        }
        chest.close();
        brain.state.property.chest_contents = contents;
    } catch {}
    if (taken > 0) {
        brain._skipRestockUntil = Date.now() + 20000;
        brain.recordSuccess('restockFromVault', `Restocked ${taken} seeds/food from vault at ${pos}`);
    } else {
        brain._skipRestockUntil = Date.now() + 60000;
    }
    brain.updateLiveMetrics(bot);
    return taken;
}

export async function eatIfHungry(bot, brain) {
    if ((bot.food ?? 20) >= 18) {
        skills.log(bot, `Hunger is good (${Math.round(bot.food)}/20).`);
        return false;
    }
    const counts = world.getInventoryCounts(bot);
    for (const food of EDIBLE_FOODS) {
        if ((counts[food] || 0) > 0) {
            const ok = await skills.consume(bot, food);
            if (ok) {
                brain.state.stats.food_consumed++;
                brain.recordSuccess('eatIfHungry', `Ate ${food}`);
                brain.updateLiveMetrics(bot);
                return true;
            }
        }
    }
    skills.log(bot, `Hungry (${Math.round(bot.food)}/20) and no edible food in inventory.`);
    return false;
}

export async function sleepInHomeBed(bot, brain) {
    if (bot.isSleeping) return true;
    await ensureInsideProperty(bot, brain);
    if (!brain.isNightOrStorm(bot)) {
        skills.log(bot, `It is daytime—stay awake and keep farming.`);
        return false;
    }
    const scan = brain.scanProperty(bot, 48);
    const homeVecBed = new Vec3(...PROPERTY_BOUNDS.home);
    const candidateBeds = [];
    if (brain.state.property.personal_home.bed) candidateBeds.push(brain.state.property.personal_home.bed);
    for (const b of (scan.beds.length > 0 ? scan.beds : brain.state.property.beds)) {
        if (isInsideProperty(b[0], b[2]) && b[2] >= 547 && homeVecBed.distanceTo(new Vec3(...b)) <= 18 && !candidateBeds.some((x) => x[0] === b[0] && x[1] === b[1] && x[2] === b[2])) {
            candidateBeds.push(b);
        }
    }

    if (candidateBeds.length === 0) {
        // #11 Smart Bed Recovery: craft & place white_bed at home if missing
        await craftAtHomeTable(bot, brain, 'white_bed', 1);
        const bedItem = bot.inventory.items().find((i) => i.name.endsWith('_bed'));
        if (bedItem) {
            const spot = new Vec3(386, 121, 557);
            const floor = bot.blockAt(spot.offset(0, -1, 0));
            const airSpot = bot.blockAt(spot);
            if (floor && airSpot?.name === 'air') {
                try {
                    await goToSmart(bot, spot, 2.5);
                    await bot.equip(bedItem, 'hand');
                    await bot.placeBlock(floor, new Vec3(0, 1, 0));
                    candidateBeds.push([386, 121, 557]);
                    brain.recordSuccess('sleepInHomeBed', 'Recovered missing home bed by crafting and placing white_bed');
                } catch {}
            }
        }
    }

    if (candidateBeds.length === 0) {
        const [hx, hy, hz] = PROPERTY_BOUNDS.home;
        await skills.goToPosition(bot, hx + 0.5, hy, hz + 0.5, 2);
        skills.log(bot, `Moved to home (384, 121, 557) but could not locate bed yet.`);
        return false;
    }

    let sleptBed = null;
    for (const bedCoords of candidateBeds.slice(0, 4)) {
        if (bot.interrupt_code) break;
        const bedPos = new Vec3(...bedCoords);
        brain.setActiveTarget('farmerSleep', bedCoords, `Walking to Bed (${bedCoords.join(', ')})`);
        await goToSmart(bot, bedPos, 1.7);
        const bedBlock = bot.blockAt(bedPos);
        if (!bedBlock || !bedBlock.name.includes('bed')) continue;

        try {
            await bot.lookAt(bedPos.offset(0.5, 0.56, 0.5), true);
            await bot.sleep(bedBlock);
            sleptBed = bedCoords;
            // Close open house doors once safely inside at bed
            try {
                const openDoors = bot.findBlocks({
                    matching: (b) => b?.name?.endsWith('_door') && b.getProperties?.().open === true,
                    maxDistance: 5,
                    count: 4,
                });
                for (const dPos of openDoors) {
                    const dBlk = bot.blockAt(dPos);
                    if (dBlk) await bot.activateBlock(dBlk);
                }
            } catch {}
            break;
        } catch (err) {
            const msg = String(err.message || err).toLowerCase();
            if (msg.includes('occupied') || msg.includes('cant click') || msg.includes('too far')) {
                brain.addBrainEvent('thought', `Bed (${bedCoords.join(', ')}) unavailable (${msg}), checking backup bed.`);
                continue;
            }
            if (msg.includes('not night') || msg.includes('not sleeping')) {
                brain._skipSleepUntil = Date.now() + 75000;
                brain.addBrainEvent('thought', 'Bed rest skipped by server clock; continuing farm work.');
                brain.updateLiveMetrics(bot);
                return false;
            }
            brain._skipSleepUntil = Date.now() + 30000;
            brain.recordFailure('sleepInHomeBed', `Could not sleep right now: ${String(err.message || err).slice(0, 80)}`);
            brain.updateLiveMetrics(bot);
            return false;
        }
    }

    if (!sleptBed) {
        brain._skipSleepUntil = Date.now() + 35000;
        brain.addBrainEvent('thought', 'No free bed available right now; resuming farm work.');
        brain.updateLiveMetrics(bot);
        return false;
    }

    const bedCoords = sleptBed;

    brain.setActiveTarget('farmerSleep', bedCoords, `Sleeping in Bed (${bedCoords.join(', ')})`);
    brain.updateLiveMetrics(bot);

    // Wait up to 12s for night skip; if another player is awake and farm is safe, wake and work lit night shift
    const maxSleepWaitMs = 12000;
    const sleepStart = Date.now();
    while (bot.isSleeping) {
        if (bot.interrupt_code) {
            try { await bot.wake(); } catch {}
            break;
        }
        const elapsed = Date.now() - sleepStart;
        if (elapsed >= maxSleepWaitMs && (brain.state.live.nearby_threats?.length ?? 0) === 0) {
            try { await bot.wake(); } catch {}
            brain._skipSleepUntil = Date.now() + 90000;
            brain.state.stats.nights_slept++;
            brain.recordSuccess('sleepInHomeBed', `Rested in home bed at ${bedCoords} (multiplayer night active; resuming lit farm)`);
            brain.updateLiveMetrics(bot);
            return true;
        }
        await new Promise((r) => setTimeout(r, 500));
    }

    brain.state.stats.nights_slept++;
    brain.state.live.last_slept_at = Date.now();
    brain._skipSleepUntil = Date.now() + 45000;
    brain.recordSuccess('sleepInHomeBed', `Slept in personal bed at ${bedCoords}`);
    brain.updateLiveMetrics(bot);
    return true;
}

export async function patrolFarm(bot, brain) {
    await ensureInsideProperty(bot, brain);
    const points = brain.state.property.patrol_points;
    let target = PROPERTY_BOUNDS.home;
    if (points && points.length > 0) {
        brain._patrolIndex = (brain._patrolIndex + 1) % points.length;
        target = points[brain._patrolIndex];
    }
    const [tx, ty, tz] = target;
    if (!isInsideProperty(tx, tz)) return false;
    brain.setActiveTarget('patrolFarm', target, `Patrolling Sector (${tx}, ${ty}, ${tz})`);
    const ok = await goToSmart(bot, new Vec3(tx, ty, tz), 2.5);
    await repairNearbyPlotSoil(bot, brain, new Vec3(tx, Math.max(120, ty - 1), tz), 7, 6);
    await skills.pickupNearbyItems(bot, 5);
    await closeOpenGates(bot);
    if (brain._patrolIndex === 0) {
        brain.state.lessons.blocked_spots = {};
    }
    const scan = brain.scanProperty(bot, 48);
    brain.state.stats.patrols_completed++;
    // Subtle anti-AFK look pulse so Aternos never idle-kicks solo farmer
    try {
        const yaw = (bot.entity?.yaw ?? 0) + (Math.random() - 0.5) * 0.5;
        await bot.look(yaw, 0, true);
    } catch { /* ignore */ }
    if (ok) {
        brain.recordSuccess('patrolFarm', `Patrolled farm sector (${tx}, ${ty}, ${tz}); mature=${scan.matureCrops.length}, empty=${scan.emptyFarmland.length}`);
    }
    skills.log(bot, `Patrolled farm sector (${tx}, ${ty}, ${tz}). Mature crops ready: ${scan.matureCrops.length}, empty farmland: ${scan.emptyFarmland.length}.`);
    return ok;
}

export async function scanHomeChests(bot, brain) {
    await ensureInsideProperty(bot, brain);
    const scan = brain.scanProperty(bot, 48);
    const homeVec = new Vec3(...PROPERTY_BOUNDS.home);
    const rawChests = (scan.chests.length > 0 ? scan.chests : brain.state.property.chests)
        .filter((c) => homeVec.distanceTo(new Vec3(...c)) <= 16 && isInsideProperty(c[0], c[2]));
    const homeChests = [];
    for (const c of rawChests) {
        if (homeChests.some((x) => x[1] === c[1] && Math.abs(x[0] - c[0]) + Math.abs(x[2] - c[2]) === 1)) continue;
        homeChests.push(c);
    }
    homeChests.splice(10);

    if (homeChests.length === 0) {
        brain._skipHomeScanUntil = Date.now() + 60000;
        return 0;
    }

    const merged = {};
    const perChest = {};
    const slotsMap = { ...(brain.state.property.chest_slots_map || {}) };
    let scannedCount = 0;

    for (const coords of homeChests) {
        if (bot.interrupt_code) break;
        const pos = new Vec3(...coords);
        if (brain.isSpotBlocked(pos)) continue;
        brain.setActiveTarget('scanHomeChests', pos, `Inspecting Home Chest (${pos.x}, ${pos.y}, ${pos.z})`);
        const reached = await goToSmart(bot, pos, 2.5);
        const blk = bot.blockAt(pos);
        if (!reached || !blk) continue;
        try {
            const chest = await bot.openContainer(blk);
            const itemsMap = {};
            for (const item of chest.containerItems()) {
                itemsMap[item.name] = (itemsMap[item.name] || 0) + item.count;
                merged[item.name] = (merged[item.name] || 0) + item.count;
            }
            slotsMap[posKey(pos)] = { used: chest.containerItems().length, total: Math.max(27, chest.inventoryStart || 27) };
            chest.close();
            perChest[posKey(pos)] = itemsMap;
            scannedCount++;
        } catch {}
    }

    if (scannedCount > 0) {
        brain.state.property.home_chests_map = perChest;
        brain.state.property.chest_slots_map = slotsMap;
        brain.state.property.chest_contents = merged;
        brain._skipHomeScanUntil = Date.now() + 180000;
        brain.recordSuccess('scanHomeChests', `Scanned ${scannedCount} home chests (${Object.keys(merged).length} item types)`);
    } else {
        brain._skipHomeScanUntil = Date.now() + 45000;
    }
    brain.updateLiveMetrics(bot);
    return scannedCount;
}

async function craftAtHomeTable(bot, brain, itemName, count = 1) {
    const tableCoords = brain.state.property.personal_home.crafting_table || brain.state.property.crafting_tables?.[0];
    let tableBlk = tableCoords ? bot.blockAt(new Vec3(...tableCoords)) : null;
    if (!tableBlk || tableBlk.name !== 'crafting_table') {
        tableBlk = bot.findBlock({ matching: (b) => b?.name === 'crafting_table' && (!b.position || isInsideProperty(b.position.x, b.position.z)), maxDistance: 48 });
    }
    if (tableBlk) await goToSmart(bot, tableBlk.position, 2.5);
    const mcId = bot.registry?.itemsByName?.[itemName]?.id;
    if (!mcId) return false;
    const recipes = bot.recipesFor(mcId, null, 1, tableBlk || null);
    if (!recipes || recipes.length === 0) return false;
    try {
        for (let i = 0; i < count; i++) {
            await bot.craft(recipes[0], 1, tableBlk || null);
            await new Promise((r) => setTimeout(r, 250));
        }
        return true;
    } catch {
        return false;
    }
}

async function ensureBestTool(bot, brain, suffix, craftTier1, craftTier2) {
    const tierOrder = [`diamond${suffix}`, `iron${suffix}`, `stone${suffix}`, `golden${suffix}`, `wooden${suffix}`];
    let held = bot.inventory.items().find((i) => i.name.endsWith(suffix));
    const lowDur = held && typeof held.durabilityUsed === 'number' && typeof held.maxDurability === 'number' && (held.maxDurability - held.durabilityUsed <= 6);
    if (!held || lowDur) {
        const homeVec = new Vec3(...PROPERTY_BOUNDS.home);
        const map = brain.state.property.home_chests_map || {};
        const mapPopulated = Object.keys(map).length >= 6;
        const homeChests = (brain.state.property.chests || [])
            .filter((c) => {
                if (!isInsideProperty(c[0], c[2]) || homeVec.distanceTo(new Vec3(...c)) > 22) return false;
                if (!mapPopulated) return true;
                const key = `${Math.floor(c[0])},${Math.floor(c[1])},${Math.floor(c[2])}`;
                const contents = map[key];
                // Skip chests already known to have zero matching tools
                return !contents || tierOrder.some((tName) => (contents[tName] || 0) > 0);
            })
            .slice(0, 14);
        for (const coords of homeChests) {
            const pos = new Vec3(...coords);
            if (brain.isSpotBlocked(pos)) continue;
            const reached = await goToSmart(bot, pos, 2.5);
            const blk = bot.blockAt(pos);
            if (!reached || !blk) continue;
            try {
                const chest = await bot.openContainer(blk);
                const cItems = chest.containerItems();
                for (const tName of tierOrder) {
                    const m = cItems.find((ci) => ci.name === tName);
                    if (m) {
                        try { await chest.withdraw(m.type, null, 1); } catch {}
                        break;
                    }
                }
                chest.close();
            } catch {}
            held = bot.inventory.items().find((i) => i.name.endsWith(suffix) && !(typeof i.durabilityUsed === 'number' && i.maxDurability - i.durabilityUsed <= 6));
            if (held) return held;
        }

        // If crafting a hoe/axe and no logs/planks in pocket, grab 1 tree from side orchard & replant sapling
        const hasWood = bot.inventory.items().some((i) => Object.prototype.hasOwnProperty.call(LOG_TO_SAPLING, i.name) || i.name.endsWith('_planks'));
        if (suffix === '_hoe' && !hasWood) {
            await harvestTrees(bot, brain, 1);
        }

        const tableCoords = brain.state.property.personal_home.crafting_table || brain.state.property.crafting_tables?.[0];
        if (tableCoords) await goToSmart(bot, new Vec3(...tableCoords), 2.5);

        // Convert raw logs -> planks -> sticks cleanly at 3x3 crafting table before crafting tool
        const logItem = bot.inventory.items().find((i) => Object.prototype.hasOwnProperty.call(LOG_TO_SAPLING, i.name));
        if (logItem) {
            const plankName = logItem.name.replace('_log', '_planks');
            await craftAtHomeTable(bot, brain, plankName, Math.min(2, logItem.count));
        }
        const plankCount = bot.inventory.items().filter((i) => i.name.endsWith('_planks')).reduce((s, i) => s + i.count, 0);
        const stickCount = bot.inventory.items().filter((i) => i.name === 'stick').reduce((s, i) => s + i.count, 0);
        if (stickCount < 2 && plankCount >= 2) {
            await craftAtHomeTable(bot, brain, 'stick', 1);
        }

        for (const recipeName of [`iron${suffix}`, craftTier1, craftTier2].filter(Boolean)) {
            const crafted = await craftAtHomeTable(bot, brain, recipeName, 1);
            if (crafted) {
                brain.state.stats.tools_crafted = (brain.state.stats.tools_crafted || 0) + 1;
                held = bot.inventory.items().find((i) => i.name.endsWith(suffix));
                if (held) return held;
            }
        }
    }
    return held || null;
}

function collectTrampledSpots(bot, brain, originPos = null, radius = 56) {
    const toTillMap = new Map();
    const considerDirtSpot = (pos, isRemembered = false) => {
        if (!pos || !isInsideProperty(pos.x, pos.z, pos.y) || pos.z < 547) return;
        if (originPos && originPos.distanceTo(pos) > radius) return;
        const k = posKey(pos);
        if (toTillMap.has(k) || brain.isSpotBlocked(pos)) return;
        const blk = bot.blockAt(pos);
        const above = bot.blockAt(pos.offset(0, 1, 0));
        if (!blk || (blk.name !== 'dirt' && blk.name !== 'grass_block' && blk.name !== 'coarse_dirt') || above?.name !== 'air') return;

        let adjFarmland = 0;
        for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
            if (bot.blockAt(pos.offset(dx, 0, dz))?.name === 'farmland') adjFarmland++;
        }
        let hasWater = false;
        for (let wx = -4; wx <= 4 && !hasWater; wx++) {
            for (let wz = -4; wz <= 4 && !hasWater; wz++) {
                if (bot.blockAt(pos.offset(wx, 0, wz))?.name === 'water') { hasWater = true; break; }
            }
        }
        if ((isRemembered || adjFarmland >= 2) && (hasWater || isRemembered)) {
            toTillMap.set(k, pos);
        }
    };

    for (const key of Object.keys(brain.state.property.plot_crops || {})) {
        const [px, pz] = key.split(',').map(Number);
        if (!Number.isFinite(px) || !Number.isFinite(pz)) continue;
        considerDirtSpot(new Vec3(px, 120, pz), true);
    }

    const farmlandBlocks = bot.findBlocks({
        matching: (b) => b?.name === 'farmland',
        point: originPos || bot.entity.position,
        maxDistance: Math.min(56, radius + 2),
        count: originPos ? 320 : 1500,
    });
    for (const fPos of farmlandBlocks) {
        for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
                if (dx === 0 && dz === 0) continue;
                considerDirtSpot(fPos.offset(dx, 0, dz), false);
            }
        }
    }
    return Array.from(toTillMap.values());
}

async function tillAndSowSpots(bot, brain, toTill, maxCount = 32, requireHoeFetch = true) {
    if (!toTill || toTill.length === 0) return 0;
    let hoeItem = requireHoeFetch
        ? await ensureBestTool(bot, brain, '_hoe', 'wooden_hoe', 'stone_hoe')
        : bot.inventory.items().find((i) => i.name.endsWith('_hoe'));
    if (!hoeItem && !requireHoeFetch) {
        hoeItem = await ensureBestTool(bot, brain, '_hoe', 'wooden_hoe', 'stone_hoe');
    }
    if (!hoeItem) {
        brain._skipRepairUntil = Date.now() + 90000;
        skills.log(bot, 'No hoe in inventory or home chests to till trampled soil.');
        return 0;
    }

    // Greedy nearest-neighbor order from current position so bot never zig-zags across farmland
    const remaining = [...toTill];
    const ordered = [];
    let cursor = bot.entity.position.clone();
    while (remaining.length > 0 && ordered.length < maxCount) {
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < remaining.length; i++) {
            const d = cursor.distanceTo(remaining[i]);
            if (d < bestDist) { bestDist = d; bestIdx = i; }
        }
        const [picked] = remaining.splice(bestIdx, 1);
        ordered.push(picked);
        cursor = picked;
    }

    let tilled = 0;
    const tillDeadline = Date.now() + 40000;
    for (const dp of ordered) {
        if (bot.interrupt_code || Date.now() > tillDeadline) break;
        brain.setActiveTarget('repairFarmSoil', dp, `Tilling trampled soil (${dp.x}, ${dp.y}, ${dp.z})`);
        if (bot.entity.position.distanceTo(dp.offset(0.5, 1, 0.5)) > 3.5) {
            const reached = await goToSmart(bot, dp.offset(0, 1, 0), 2.8);
            if (!reached) { brain.recordFailure('repairFarmSoil', `Unreachable soil ${dp}`, dp); continue; }
        }
        if (Math.floor(bot.entity.position.x) === dp.x && Math.floor(bot.entity.position.z) === dp.z) {
            for (const [sx, sz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
                const cand = bot.blockAt(dp.offset(sx, 1, sz));
                const floorC = bot.blockAt(dp.offset(sx, 0, sz));
                if (cand?.name === 'air' && floorC?.boundingBox === 'block') {
                    await skills.goToPosition(bot, dp.x + sx + 0.5, dp.y + 1, dp.z + sz + 0.5, 0.6);
                    break;
                }
            }
        }

        const dirtBlk = bot.blockAt(dp);
        const above = bot.blockAt(dp.offset(0, 1, 0));
        if (!dirtBlk || (dirtBlk.name !== 'dirt' && dirtBlk.name !== 'grass_block' && dirtBlk.name !== 'coarse_dirt') || above?.name !== 'air') continue;

        try {
            hoeItem = bot.inventory.items().find((i) => i.name.endsWith('_hoe'));
            if (!hoeItem) break;
            await bot.lookAt(dp.offset(0.5, 1, 0.5), true);
            await bot.equip(hoeItem, 'hand');
            await bot.activateBlock(dirtBlk, new Vec3(0, 1, 0));

            let soilNow = bot.blockAt(dp);
            for (let w = 0; w < 8 && soilNow?.name !== 'farmland'; w++) {
                await new Promise((r) => setTimeout(r, 100));
                soilNow = bot.blockAt(dp);
            }
            if (soilNow?.name !== 'farmland') {
                const retryBlk = bot.blockAt(dp);
                if (retryBlk && (retryBlk.name === 'dirt' || retryBlk.name === 'grass_block' || retryBlk.name === 'coarse_dirt')) {
                    await bot.equip(hoeItem, 'hand');
                    await bot.activateBlock(retryBlk, new Vec3(0, 1, 0));
                    for (let w = 0; w < 8 && soilNow?.name !== 'farmland'; w++) {
                        await new Promise((r) => setTimeout(r, 100));
                        soilNow = bot.blockAt(dp);
                    }
                }
            }
            if (soilNow?.name === 'farmland') {
                tilled++;
                brain.state.stats.soil_tilled = (brain.state.stats.soil_tilled || 0) + 1;
                const prefSeed = brain.state.property.plot_crops?.[`${dp.x},${dp.z}`];
                const seedItem = (prefSeed && bot.inventory.items().find((i) => i.name === prefSeed)) ||
                                 bot.inventory.items().find((i) => PLANTABLE_SEEDS.has(i.name));
                if (seedItem) {
                    try {
                        await bot.equip(seedItem, 'hand');
                        await bot.placeBlock(soilNow, new Vec3(0, 1, 0));
                        for (let sw = 0; sw < 4; sw++) {
                            await new Promise((r) => setTimeout(r, 80));
                            const plantedBlk = bot.blockAt(dp.offset(0, 1, 0));
                            if (plantedBlk && plantedBlk.name !== 'air') {
                                brain.state.stats.crops_replanted++;
                                break;
                            }
                        }
                    } catch {}
                }
            } else {
                brain.recordFailure('repairFarmSoil', `Hoe did not convert ${dirtBlk.name} at ${dp} to farmland`, dp);
            }
        } catch (err) {
            brain.recordFailure('repairFarmSoil', err.message, dp);
        }
    }
    return tilled;
}

async function repairNearbyPlotSoil(bot, brain, centerPos, radius = 6, maxLocal = 5) {
    if (!centerPos || !isInsideProperty(centerPos.x, centerPos.z) || centerPos.z < 547) return 0;
    const localSpots = collectTrampledSpots(bot, brain, centerPos, radius);
    if (localSpots.length === 0) return 0;
    const tilled = await tillAndSowSpots(bot, brain, localSpots, maxLocal, false);
    if (tilled > 0) {
        brain.recordSuccess('repairFarmSoil', `Plot-first repair: verified tilled ${tilled} trampled spot(s) on plot (${Math.floor(centerPos.x)}, ${Math.floor(centerPos.z)})`);
    }
    return tilled;
}

export async function repairAndTillFarm(bot, brain, maxCount = 32) {
    await ensureInsideProperty(bot, brain);

    // #12 Creeper / Enderman Hole Auto-Fill: patch 1-block ground craters using dirt (away from water channels)
    let dirtItem = bot.inventory.items().find((i) => i.name === 'dirt');
    if (dirtItem) {
        const airPockets = bot.findBlocks({
            matching: (b) => b?.name === 'air' && (!b.position || b.position.y === 120),
            maxDistance: 28,
            count: 40,
        });
        for (const hPos of airPockets.slice(0, 6)) {
            if (!isInsideProperty(hPos.x, hPos.z) || brain.isSpotBlocked(hPos)) continue;
            const floor = bot.blockAt(hPos.offset(0, -1, 0));
            if (!floor || floor.boundingBox !== 'block') continue;
            let solidRim = 0;
            let nearWater = false;
            for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
                const rim = bot.blockAt(hPos.offset(dx, 0, dz));
                if (rim?.name === 'water') nearWater = true;
                if (rim && (rim.name === 'dirt' || rim.name === 'grass_block' || rim.name === 'farmland')) solidRim++;
            }
            if (!nearWater && solidRim >= 3) {
                if (await goToSmart(bot, hPos, 2.5)) {
                    try {
                        await bot.equip(dirtItem, 'hand');
                        await bot.placeBlock(floor, new Vec3(0, 1, 0));
                        brain.state.stats.holes_repaired = (brain.state.stats.holes_repaired || 0) + 1;
                        dirtItem = bot.inventory.items().find((i) => i.name === 'dirt');
                        if (!dirtItem) break;
                    } catch {}
                }
            }
        }
    }

    if (bot.entity.position.x > 362) {
        await goToSmart(bot, new Vec3(336, 121, 577), 3.5);
    }

    const toTill = collectTrampledSpots(bot, brain, null, 56);
    if (toTill.length === 0) {
        brain._skipRepairUntil = Date.now() + 20000;
        skills.log(bot, 'All farmland plots intact (0 trampled dirt spots found).');
        return 0;
    }

    const tilled = await tillAndSowSpots(bot, brain, toTill, maxCount, true);
    if (tilled > 0) {
        brain._skipRepairUntil = toTill.length > maxCount ? Date.now() + 3000 : Date.now() + 18000;
        brain.recordSuccess('repairFarmSoil', `Verified tilled & repaired ${tilled}/${toTill.length} trampled farm spots`);
    } else {
        brain._skipRepairUntil = Date.now() + 25000;
    }
    brain.scanProperty(bot, 48);
    brain.updateLiveMetrics(bot);
    return tilled;
}

export async function tendAnimals(bot, brain, maxFeed = 8) {
    await ensureInsideProperty(bot, brain);
    brain._entityBreedCooldowns ??= {};
    const now = Date.now();
    for (const [id, until] of Object.entries(brain._entityBreedCooldowns)) {
        if (now > until) delete brain._entityBreedCooldowns[id];
    }

    // Grab shears or wheat/carrot from home chest if needed and available
    let counts = world.getInventoryCounts(bot);
    if ((counts.wheat || 0) < 4 || !counts.shears) {
        const homeChest = brain.state.property.personal_home.chest || brain.state.property.chests?.[0];
        if (homeChest) {
            const pos = new Vec3(...homeChest);
            if (await goToSmart(bot, pos, 2.5)) {
                const blk = bot.blockAt(pos);
                if (blk) {
                    if ((counts.wheat || 0) < 4) await skills.takeFromChest(bot, 'wheat', 8, blk);
                    if (!counts.shears) await skills.takeFromChest(bot, 'shears', 1, blk);
                }
            }
            counts = world.getInventoryCounts(bot);
        }
    }

    const bySpecies = new Map();
    for (const ent of Object.values(bot.entities || {})) {
        if (!ent?.position || ent === bot.entity) continue;
        if (!isInsideProperty(ent.position.x, ent.position.z)) continue;
        const ename = String(ent.name || '').toLowerCase();
        const spec = ANIMAL_BREEDING_GUIDE.find((b) => b.type === ename);
        if (!spec) continue;
        // Detect baby mobs (metadata[16] baby boolean in MC entity ageable mobs or small hitbox)
        const isBaby = ent.metadata?.[16] === true || (typeof ent.height === 'number' && ent.height > 0 && ent.height < 0.72 && ename !== 'chicken' && ename !== 'rabbit');
        const list = bySpecies.get(ename) || [];
        list.push({ ent, ename, spec, isBaby, dist: bot.entity.position.distanceTo(ent.position) });
        bySpecies.set(ename, list);
    }

    const actionsQueue = [];
    const shearsItem = bot.inventory.items().find((i) => i.name === 'shears');
    const emptyBucket = bot.inventory.items().find((i) => i.name === 'bucket');

    for (const [ename, group] of bySpecies.entries()) {
        const adults = group.filter((g) => !g.isBaby && !brain._entityBreedCooldowns[g.ent.id]);
        const babies = group.filter((g) => g.isBaby && !brain._entityBreedCooldowns[g.ent.id]);

        // Only breed adults if >= 2 eligible adults exist and herd < 16 (prevents entity cramming & lag)
        if (adults.length >= 2 && group.length < 16) {
            const pairCount = Math.floor(adults.length / 2) * 2;
            for (const a of adults.sort((x, y) => x.dist - y.dist).slice(0, pairCount)) {
                const foodName = a.spec.foods.find((f) => (counts[f] || 0) > a.spec.keep);
                if (foodName) actionsQueue.push({ ...a, mode: 'breed', foodName });
            }
        }
        // Feed baby animals with surplus food to speed up growth by 10% ("bacha barano")
        for (const b of babies.sort((x, y) => x.dist - y.dist).slice(0, 3)) {
            const foodName = b.spec.foods.find((f) => (counts[f] || 0) > b.spec.keep + 6);
            if (foodName) actionsQueue.push({ ...b, mode: 'grow_baby', foodName });
        }
        // Peacefully shear adult sheep if shears held
        if (ename === 'sheep' && shearsItem) {
            for (const s of group.filter((g) => !g.isBaby)) {
                const woolFlag = s.ent.metadata?.[17];
                const isSheared = typeof woolFlag === 'number' && (woolFlag & 16) !== 0;
                if (!isSheared && !brain._entityBreedCooldowns[`shear_${s.ent.id}`]) {
                    actionsQueue.push({ ...s, mode: 'shear', foodName: 'shears' });
                }
            }
        }
        // Peacefully collect milk from cows if holding an empty bucket
        if (ename === 'cow' && emptyBucket) {
            const targetCow = group.find((g) => !g.isBaby && !brain._entityBreedCooldowns[`milk_${g.ent.id}`]);
            if (targetCow) {
                actionsQueue.push({ ...targetCow, mode: 'milk', foodName: 'bucket' });
            }
        }
    }

    if (actionsQueue.length === 0) {
        brain._skipBreedUntil = Date.now() + 60000;
        return 0;
    }

    actionsQueue.sort((a, b) => a.dist - b.dist);
    let tended = 0;
    let consecutiveReachFailures = 0;
    const tendDeadline = Date.now() + 32000;
    for (const t of actionsQueue.slice(0, maxFeed)) {
        if (bot.interrupt_code || Date.now() > (tendDeadline - 12000)) break;
        const item = bot.inventory.items().find((i) => i.name === t.foodName);
        if (!item) continue;
        const ep = t.ent.position;
        const verb = t.mode === 'shear' ? 'Shearing' : (t.mode === 'milk' ? 'Milking' : (t.mode === 'grow_baby' ? 'Raising baby' : 'Breeding'));
        brain.setActiveTarget('tendAnimals', ep, `${verb} ${t.ename}`);
        const reached = await goToSmart(bot, ep, 2.5);
        if (!reached || !t.ent?.position || bot.entity.position.distanceTo(t.ent.position) > 4.2) {
            consecutiveReachFailures++;
            if (consecutiveReachFailures >= 2) break;
            continue;
        }
        consecutiveReachFailures = 0;
        try {
            const liveEp = t.ent.position;
            await bot.lookAt(liveEp.offset(0, 0.7, 0), true);
            await bot.equip(item, 'hand');
            await bot.activateEntity(t.ent);
            tended++;
            if (t.mode === 'breed') {
                brain.state.stats.animals_bred = (brain.state.stats.animals_bred || 0) + 1;
                brain._entityBreedCooldowns[t.ent.id] = Date.now() + 305000; // 5-min MC adult breed cooldown
            } else if (t.mode === 'grow_baby') {
                brain._entityBreedCooldowns[t.ent.id] = Date.now() + 25000; // baby feed cooldown
            } else if (t.mode === 'shear') {
                brain._entityBreedCooldowns[`shear_${t.ent.id}`] = Date.now() + 180000;
            } else if (t.mode === 'milk') {
                brain._entityBreedCooldowns[`milk_${t.ent.id}`] = Date.now() + 180000;
            }
            await new Promise((r) => setTimeout(r, 180));
        } catch {}
    }

    await skills.pickupNearbyItems(bot, 6);

    // #8 Optional Surplus Herd Cull & Cook (OFF by default; only runs if user enables cull_surplus_animals)
    if (brain.state.live.cull_surplus_animals) {
        for (const ename of ['cow', 'pig', 'sheep', 'chicken']) {
            const adults = (bySpecies.get(ename) || []).filter((g) => !g.isBaby);
            if (adults.length > 16) {
                const targetCull = adults[adults.length - 1];
                brain.setActiveTarget('tendAnimals', targetCull.ent.position, `Managing overcrowded ${ename} herd (${adults.length} adults)`);
                if (await goToSmart(bot, targetCull.ent.position, 2.5)) {
                    try { await skills.attackEntity(bot, targetCull.ent, true); } catch {}
                    await skills.pickupNearbyItems(bot, 5);
                }
                break;
            }
        }
    }

    // #5 Chicken Egg Hatching: if fewer than 8 chickens inside property and holding eggs, throw into grass pen
    const chickenGroup = bySpecies.get('chicken') || [];
    const eggItems = bot.inventory.items().filter((i) => i.name === 'egg' || i.name === 'brown_egg' || i.name === 'blue_egg');
    const totalEggs = eggItems.reduce((s, i) => s + i.count, 0);
    if (Date.now() < tendDeadline && chickenGroup.length < 8 && totalEggs >= 2) {
        const dropTarget = chickenGroup[0]?.ent?.position || new Vec3(325, 121, 577);
        if (isInsideProperty(dropTarget.x, dropTarget.z) && await goToSmart(bot, dropTarget, 2.5)) {
            const throws = Math.min(3, totalEggs);
            brain.setActiveTarget('tendAnimals', dropTarget, `Hatching ${throws} eggs into chicken pen`);
            for (let k = 0; k < throws; k++) {
                const eggItem = bot.inventory.items().find((i) => i.name === 'egg' || i.name === 'brown_egg' || i.name === 'blue_egg');
                if (!eggItem) break;
                try {
                    await bot.equip(eggItem, 'hand');
                    await bot.lookAt(dropTarget.offset(0, 0.2, 0), true);
                    bot.activateItem();
                    brain.state.stats.eggs_hatched = (brain.state.stats.eggs_hatched || 0) + 1;
                    tended++;
                    await new Promise((r) => setTimeout(r, 220));
                } catch {}
            }
        }
    }

    // #5 Escaped Animal Lure & Pen Rescue: lead escaped livestock off crop plots back to middle paddock (325, 121, 577)
    if (Date.now() < tendDeadline) for (const ent of Object.values(bot.entities || {})) {
        if (Date.now() >= tendDeadline) break;
        if (!ent?.position || ent === bot.entity) continue;
        const ename = String(ent.name || '').toLowerCase();
        if (!['cow', 'sheep', 'pig'].includes(ename)) continue;
        if (!isInsideProperty(ent.position.x, ent.position.z)) continue;
        const under = bot.blockAt(ent.position.floored());
        const nearCrop = (ent.position.x < 318 || ent.position.x > 336) || under?.name === 'farmland' || ALLOWED_CROPS.has(under?.name);
        if (!nearCrop) continue;
        const lureName = ename === 'pig' ? ['carrot', 'potato'].find((n) => (counts[n] || 0) > 0) : ((counts.wheat || 0) > 0 ? 'wheat' : null);
        if (!lureName) continue;
        const lureItem = bot.inventory.items().find((i) => i.name === lureName);
        if (!lureItem) continue;
        brain.setActiveTarget('tendAnimals', ent.position, `Rescuing escaped ${ename} back into middle pen`);
        if (await goToSmart(bot, ent.position, 2.8)) {
            try {
                await bot.equip(lureItem, 'hand');
                await bot.lookAt(ent.position.offset(0, 0.8, 0), true);
                await new Promise((r) => setTimeout(r, 700));
                await goToSmart(bot, new Vec3(325, 121, 577), 2.5);
                await new Promise((r) => setTimeout(r, 1400));
                brain.state.stats.animals_rescued = (brain.state.stats.animals_rescued || 0) + 1;
                tended++;
            } catch {}
        }
        break;
    }

    // #6 Iron Golem Guard Healer: heal cracked village/farm iron golems with iron_ingot
    if (Date.now() < tendDeadline) for (const ent of Object.values(bot.entities || {})) {
        if (!ent?.position || String(ent.name || '').toLowerCase() !== 'iron_golem') continue;
        if (!isInsideProperty(ent.position.x, ent.position.z)) continue;
        const hp = typeof ent.metadata?.[9] === 'number' ? ent.metadata[9] : 100;
        if (hp >= 85) continue;
        let ingot = bot.inventory.items().find((i) => i.name === 'iron_ingot');
        if (!ingot && (brain.state.property.chest_contents?.iron_ingot || 0) > 0) {
            const hc = brain.state.property.personal_home.chest || brain.state.property.chests?.[0];
            if (hc && await goToSmart(bot, new Vec3(...hc), 2.5)) {
                const blk = bot.blockAt(new Vec3(...hc));
                if (blk) await skills.takeFromChest(bot, 'iron_ingot', 2, blk);
                ingot = bot.inventory.items().find((i) => i.name === 'iron_ingot');
            }
        }
        if (ingot && await goToSmart(bot, ent.position, 2.8)) {
            try {
                await bot.equip(ingot, 'hand');
                await bot.lookAt(ent.position.offset(0, 1.4, 0), true);
                await bot.activateEntity(ent);
                brain.state.stats.golems_healed = (brain.state.stats.golems_healed || 0) + 1;
                tended++;
            } catch {}
        }
        break;
    }

    await closeOpenGates(bot);
    brain._skipBreedUntil = Date.now() + 90000;
    if (tended > 0) {
        brain.recordSuccess('tendAnimals', `Animal care complete: ${tended} breeding/raising/shearing/milking actions`);
    }
    brain.updateLiveMetrics(bot);
    return tended;
}

export async function useBoneMeal(bot, brain, maxCount = 6) {
    await ensureInsideProperty(bot, brain);
    let mealItem = bot.inventory.items().find((i) => i.name === 'bone_meal');
    if (!mealItem && (brain.state.property.chest_contents?.bone_meal || 0) > 0) {
        const homeChest = brain.state.property.personal_home.chest || brain.state.property.chests?.[0];
        if (homeChest) {
            const pos = new Vec3(...homeChest);
            if (await goToSmart(bot, pos, 2.5)) {
                const blk = bot.blockAt(pos);
                if (blk) await skills.takeFromChest(bot, 'bone_meal', 16, blk);
                mealItem = bot.inventory.items().find((i) => i.name === 'bone_meal');
            }
        }
    }
    if (!mealItem) {
        brain._skipBoneMealUntil = Date.now() + 120000;
        return 0;
    }

    const candidates = bot.findBlocks({
        matching: (b) => b && (Object.prototype.hasOwnProperty.call(BONE_MEAL_MAX_AGE, b.name) || b.name.endsWith('_sapling')),
        maxDistance: 44,
        count: 600,
    });

    const immature = [];
    for (const pos of candidates) {
        if (!isInsideProperty(pos.x, pos.z, pos.y) || brain.isSpotBlocked(pos)) continue;
        const blk = bot.blockAt(pos);
        if (!blk) continue;
        if (blk.name.endsWith('_sapling')) {
            if ((world.getInventoryCounts(bot).bone_meal || 0) >= 24) {
                immature.push({ pos, dist: bot.entity.position.distanceTo(pos), name: blk.name, isSapling: true });
            }
            continue;
        }
        const maxAge = BONE_MEAL_MAX_AGE[blk.name];
        const age = Number(blk.getProperties?.().age ?? 0);
        if (age < maxAge) {
            immature.push({ pos, dist: bot.entity.position.distanceTo(pos), name: blk.name, isSapling: false });
        }
    }

    if (immature.length === 0) {
        brain._skipBoneMealUntil = Date.now() + 75000;
        return 0;
    }

    immature.sort((a, b) => a.dist - b.dist);
    let applied = 0;
    for (const target of immature.slice(0, maxCount)) {
        if (bot.interrupt_code) break;
        mealItem = bot.inventory.items().find((i) => i.name === 'bone_meal');
        if (!mealItem) break;
        brain.setActiveTarget('useBoneMeal', target.pos, `Fertilizing ${target.name} with bone meal`);
        const reached = await goToSmart(bot, target.pos, 2.8);
        if (!reached) continue;
        for (let spray = 0; spray < 2; spray++) {
            mealItem = bot.inventory.items().find((i) => i.name === 'bone_meal');
            const blk = bot.blockAt(target.pos);
            if (!mealItem || !blk) break;
            if (target.isSapling) {
                if (!blk.name.endsWith('_sapling')) break;
            } else {
                const maxAge = BONE_MEAL_MAX_AGE[blk.name];
                if (maxAge === undefined || Number(blk.getProperties?.().age ?? 0) >= maxAge) break;
            }
            try {
                await bot.equip(mealItem, 'hand');
                await bot.lookAt(target.pos.offset(0.5, 0.3, 0.5), true);
                await bot.activateBlock(blk);
                applied++;
                brain.state.stats.crops_fertilized = (brain.state.stats.crops_fertilized || 0) + 1;
                await new Promise((r) => setTimeout(r, 150));
            } catch {
                break;
            }
        }
    }

    brain._skipBoneMealUntil = Date.now() + 60000;
    if (applied > 0) {
        brain.recordSuccess('useBoneMeal', `Applied bone meal ${applied} times to immature crops`);
    }
    brain.updateLiveMetrics(bot);
    return applied;
}

async function closeOpenGates(bot, radius = 5) {
    try {
        const gates = bot.findBlocks({
            matching: (b) => b?.name?.endsWith('_fence_gate') && b.getProperties?.().open === true,
            maxDistance: radius,
            count: 6,
        });
        for (const gPos of gates) {
            // Do not close a gate while standing directly inside its block
            const bx = Math.floor(bot.entity.position.x);
            const bz = Math.floor(bot.entity.position.z);
            if (bx === gPos.x && bz === gPos.z) continue;
            const gBlk = bot.blockAt(gPos);
            if (gBlk) await bot.activateBlock(gBlk);
        }
    } catch {}
}

function isProtectedStructureNeighbor(bot, pos) {
    const blockedTerms = [
        'planks', 'stairs', 'slab', 'glass', 'chest',
        'bed', 'door', 'stripped_', 'furnace', 'crafting_table',
        'carpet', 'terracotta', 'concrete',
    ];
    for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
            for (let dy = 0; dy <= 2; dy++) {
                if (dx === 0 && dz === 0 && dy > 0) continue;
                const nb = bot.blockAt(pos.offset(dx, dy, dz));
                if (!nb) continue;
                if (blockedTerms.some((t) => nb.name.includes(t))) return true;
            }
        }
    }
    const homeCenter = new Vec3(...PROPERTY_BOUNDS.home);
    if (pos.distanceTo(homeCenter) <= 12) return true;
    return false;
}

async function plantSaplingAt(bot, brain, basePos, preferredSapling = 'oak_sapling') {
    if (!basePos || !isInsideProperty(basePos.x, basePos.z, basePos.y) || basePos.z < 549) return false;
    const soilPos = basePos.offset(0, -1, 0);
    const airBlk = bot.blockAt(basePos);
    const soilBlk = bot.blockAt(soilPos);
    if (!airBlk || (airBlk.name !== 'air' && airBlk.name !== 'cave_air') || !soilBlk || !TREE_SOIL_BLOCKS.has(soilBlk.name)) {
        return false;
    }

    let sapItem = bot.inventory.items().find((i) => i.name === preferredSapling) ||
        bot.inventory.items().find((i) => i.name.endsWith('_sapling') || i.name === 'mangrove_propagule');
    if (!sapItem) {
        await skills.pickupNearbyItems(bot, 8);
        sapItem = bot.inventory.items().find((i) => i.name === preferredSapling) ||
            bot.inventory.items().find((i) => i.name.endsWith('_sapling') || i.name === 'mangrove_propagule');
    }
    if (!sapItem) return false;

    if (bot.entity.position.distanceTo(basePos.offset(0.5, 0.5, 0.5)) > 3.2) {
        if (!(await goToSmart(bot, basePos, 2.4))) return false;
    }
    // Step off target tree spot so player hitbox never blocks sapling placement
    if (Math.floor(bot.entity.position.x) === basePos.x && Math.floor(bot.entity.position.z) === basePos.z) {
        for (const [sx, sz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
            const cand = bot.blockAt(basePos.offset(sx, 0, sz));
            const floorC = bot.blockAt(basePos.offset(sx, -1, sz));
            if (cand?.name === 'air' && floorC?.boundingBox === 'block') {
                await skills.goToPosition(bot, basePos.x + sx + 0.5, basePos.y, basePos.z + sz + 0.5, 0.6);
                break;
            }
        }
    }

    const soilAfter = bot.blockAt(soilPos);
    const airAfter = bot.blockAt(basePos);
    if (!soilAfter || !airAfter || (airAfter.name !== 'air' && airAfter.name !== 'cave_air')) return false;
    try {
        await bot.equip(sapItem, 'hand');
        await bot.lookAt(soilPos.offset(0.5, 1.0, 0.5), true);
        await bot.placeBlock(soilAfter, new Vec3(0, 1, 0));
        for (let w = 0; w < 6; w++) {
            await new Promise((r) => setTimeout(r, 100));
            const placed = bot.blockAt(basePos);
            if (placed && (placed.name.endsWith('_sapling') || placed.name === 'mangrove_propagule')) {
                brain.state.stats.saplings_planted = (brain.state.stats.saplings_planted || 0) + 1;
                if ((world.getInventoryCounts(bot).bone_meal || 0) >= 24) {
                    for (let b = 0; b < 2; b++) {
                        const meal = bot.inventory.items().find((i) => i.name === 'bone_meal');
                        const sapBlk = bot.blockAt(basePos);
                        if (!meal || !sapBlk || !sapBlk.name.endsWith('_sapling')) break;
                        await bot.equip(meal, 'hand');
                        await bot.activateBlock(sapBlk);
                        brain.state.stats.crops_fertilized = (brain.state.stats.crops_fertilized || 0) + 1;
                    }
                }
                return true;
            }
        }
    } catch {}
    return false;
}

export async function harvestTrees(bot, brain, maxTrees = 1) {
    await ensureInsideProperty(bot, brain);
    const homeVec = new Vec3(...PROPERTY_BOUNDS.home);
    brain.state.property.empty_tree_spots ??= [];

    // Replant any previously chopped empty orchard spots first before cutting another tree
    const heldSapFirst = bot.inventory.items().find((i) => i.name.endsWith('_sapling') || i.name === 'mangrove_propagule');
    if (heldSapFirst && brain.state.property.empty_tree_spots.length > 0) {
        const remainingSpots = [];
        for (const spot of brain.state.property.empty_tree_spots) {
            const [sx, sy, sz, sName] = spot;
            const bPos = new Vec3(sx, sy, sz);
            const okPlant = await plantSaplingAt(bot, brain, bPos, sName || heldSapFirst.name);
            if (!okPlant) {
                const blk = bot.blockAt(bPos);
                if (!blk || blk.name === 'air' || blk.name === 'cave_air') remainingSpots.push(spot);
            } else {
                brain.recordSuccess('harvestTrees', `Replanted missing orchard sapling at (${sx}, ${sy}, ${sz})`);
            }
        }
        brain.state.property.empty_tree_spots = remainingSpots;
    }

    // Grab/upgrade/craft best axe automatically
    let axeItem = await ensureBestTool(bot, brain, '_axe', 'stone_axe', 'wooden_axe');

    const scanCandidates = (candidates) => {
        const found = [];
        const seenBases = new Set();
        for (const lPos of candidates) {
            if (!isInsideProperty(lPos.x, lPos.z, lPos.y)) continue;
            if (lPos.z < 549) continue; // Never touch decorative wood/trees in North villager house / trading hall zone
            if (lPos.distanceTo(homeVec) <= 12) continue;

            const bKey = posKey(lPos);
            if (seenBases.has(bKey) || brain.isSpotBlocked(lPos)) continue;

            const logBlk = bot.blockAt(lPos);
            const belowBlk = bot.blockAt(lPos.offset(0, -1, 0));
            if (!logBlk || !belowBlk || !TREE_SOIL_BLOCKS.has(belowBlk.name)) continue;
            if (isProtectedStructureNeighbor(bot, lPos)) continue;

            const trunkLogs = [lPos];
            let maxY = lPos.y;
            let leafCount = 0;
            for (let dy = 1; dy <= 9; dy++) {
                const checkPos = lPos.offset(0, dy, 0);
                if (!isInsideProperty(checkPos.x, checkPos.z, checkPos.y)) break;
                const upBlk = bot.blockAt(checkPos);
                if (!upBlk) break;
                if (upBlk.name === logBlk.name) {
                    trunkLogs.push(checkPos);
                    maxY = checkPos.y;
                } else if (upBlk.name.endsWith('_leaves')) {
                    leafCount++;
                }
            }
            for (let dy = Math.max(2, maxY - lPos.y - 2); dy <= Math.min(9, maxY - lPos.y + 2); dy++) {
                for (let dx = -2; dx <= 2; dx++) {
                    for (let dz = -2; dz <= 2; dz++) {
                        if (dx === 0 && dz === 0 && dy <= (maxY - lPos.y)) continue;
                        const cPos = lPos.offset(dx, dy, dz);
                        const cBlk = bot.blockAt(cPos);
                        if (!cBlk) continue;
                        if (cBlk.name.endsWith('_leaves')) leafCount++;
                        else if (cBlk.name === logBlk.name && Math.abs(dx) <= 1 && Math.abs(dz) <= 1 && dy <= 5) {
                            trunkLogs.push(cPos);
                        }
                    }
                }
            }

            if (leafCount < 4 || trunkLogs.length < 2) continue;
            seenBases.add(bKey);
            found.push({
                basePos: lPos,
                soilPos: lPos.offset(0, -1, 0),
                logName: logBlk.name,
                saplingName: LOG_TO_SAPLING[logBlk.name],
                logs: trunkLogs.filter((p) => p.y - lPos.y <= 5),
                dist: bot.entity.position.distanceTo(lPos),
            });
        }
        return found;
    };

    const logCandidates = bot.findBlocks({
        matching: (b) => b && Object.prototype.hasOwnProperty.call(LOG_TO_SAPLING, b.name),
        maxDistance: 56,
        count: 600,
    });
    let trees = scanCandidates(logCandidates);
    if (trees.length === 0 && bot.entity.position.x > 312) {
        const orchardGoal = brain.state.property.world_atlas?.orchard_trees?.[0]?.pos || [292, 121, 577];
        brain.setActiveTarget('harvestTrees', orchardGoal, `Walking to side orchard sector (${orchardGoal.join(', ')})`);
        await goToSmart(bot, new Vec3(orchardGoal[0] + 2, orchardGoal[1], orchardGoal[2]), 3.5);
        await new Promise((r) => setTimeout(r, 400));
        const orchardLogs = bot.findBlocks({
            matching: (b) => b && Object.prototype.hasOwnProperty.call(LOG_TO_SAPLING, b.name),
            maxDistance: 44,
            count: 600,
        });
        trees = scanCandidates(orchardLogs);
    }

    if (trees.length === 0) {
        brain._skipTreeUntil = Date.now() + 90000;
        skills.log(bot, 'No safe natural trees ready to harvest inside property.');
        return 0;
    }

    trees.sort((a, b) => a.dist - b.dist);
    let choppedTrees = 0;

    for (const tree of trees.slice(0, maxTrees)) {
        if (bot.interrupt_code) break;
        brain.setActiveTarget('harvestTrees', tree.basePos, `Harvesting ${tree.logName} tree at (${tree.basePos.x}, ${tree.basePos.y}, ${tree.basePos.z})`);
        const reached = await goToSmart(bot, tree.basePos, 2.8);
        if (!reached) {
            brain.recordFailure('harvestTrees', `Could not reach tree at ${tree.basePos}`, tree.basePos);
            continue;
        }

        // Chop logs bottom-up so reachable blocks come off cleanly
        const sortedLogs = tree.logs.sort((a, b) => a.y - b.y);
        let choppedAny = false;
        for (const lPos of sortedLogs) {
            if (bot.interrupt_code) break;
            const blk = bot.blockAt(lPos);
            if (!blk || !Object.prototype.hasOwnProperty.call(LOG_TO_SAPLING, blk.name)) continue;
            if (bot.entity.position.distanceTo(lPos) > 4.4) {
                await goToSmart(bot, tree.basePos, 2.4);
            }
            axeItem = bot.inventory.items().find((i) => i.name.endsWith('_axe'));
            if (axeItem) {
                try { await bot.equip(axeItem, 'hand'); } catch {}
            }
            try {
                await bot.lookAt(lPos.offset(0.5, 0.5, 0.5), true);
                await bot.dig(blk);
                choppedAny = true;
            } catch {}
        }

        if (!choppedAny) continue;
        choppedTrees++;
        brain.state.stats.trees_chopped = (brain.state.stats.trees_chopped || 0) + 1;

        // Gather fallen logs and saplings
        await new Promise((r) => setTimeout(r, 900));
        await skills.pickupNearbyItems(bot, 7);

        // Immediately replant matching sapling (break leaves if none dropped yet, or fetch from any scanned chest)
        let replantedHere = await plantSaplingAt(bot, brain, tree.basePos, tree.saplingName);
        if (!replantedHere) {
            // Actively break nearby tree leaves to immediately pop saplings instead of waiting 30s+ for decay
            const leafBlocks = bot.findBlocks({
                matching: (b) => b?.name?.endsWith('_leaves'),
                point: tree.basePos.offset(0, 3, 0),
                maxDistance: 5,
                count: 14,
            });
            for (const lp of leafBlocks.slice(0, 12)) {
                if (bot.interrupt_code || !isInsideProperty(lp.x, lp.z)) break;
                const lBlk = bot.blockAt(lp);
                if (!lBlk || !lBlk.name.endsWith('_leaves')) continue;
                try {
                    await bot.lookAt(lp.offset(0.5, 0.5, 0.5), true);
                    await bot.dig(lBlk);
                } catch {}
                if (bot.inventory.items().some((i) => i.name.endsWith('_sapling'))) break;
            }
            await new Promise((r) => setTimeout(r, 900));
            replantedHere = await plantSaplingAt(bot, brain, tree.basePos, tree.saplingName);
        }
        if (!replantedHere) {
            // Search all known home chests holding saplings
            const chestMap = brain.state.property.home_chests_map || {};
            const sapChests = (brain.state.property.chests || []).filter((c) => {
                if (!isInsideProperty(c[0], c[2]) || homeVec.distanceTo(new Vec3(...c)) > 22) return false;
                const entry = chestMap[`${Math.floor(c[0])},${Math.floor(c[1])},${Math.floor(c[2])}`];
                return !entry || Object.keys(entry).some((k) => k === tree.saplingName || k.endsWith('_sapling'));
            }).slice(0, 6);
            for (const hc of sapChests) {
                const cPos = new Vec3(...hc);
                if (await goToSmart(bot, cPos, 2.5)) {
                    const cBlk = bot.blockAt(cPos);
                    if (cBlk && ((await skills.takeFromChest(bot, tree.saplingName, 4, cBlk)) || (await skills.takeFromChest(bot, 'oak_sapling', 4, cBlk)))) {
                        break;
                    }
                }
            }
            replantedHere = await plantSaplingAt(bot, brain, tree.basePos, tree.saplingName);
        }
        if (!replantedHere) {
            const spotArr = [tree.basePos.x, tree.basePos.y, tree.basePos.z, tree.saplingName];
            if (!brain.state.property.empty_tree_spots.some((s) => s[0] === spotArr[0] && s[1] === spotArr[1] && s[2] === spotArr[2])) {
                brain.state.property.empty_tree_spots.push(spotArr);
            }
            brain.recordSuccess('harvestTrees', `Chopped ${tree.logName} tree at (${tree.basePos.x}, ${tree.basePos.y}, ${tree.basePos.z}); queued spot for sapling replant`);
        } else {
            brain.state.property.empty_tree_spots = (brain.state.property.empty_tree_spots || []).filter((s) => !(s[0] === tree.basePos.x && s[2] === tree.basePos.z));
            brain.recordSuccess('harvestTrees', `Chopped ${tree.logName} tree & verified replanted ${tree.saplingName} at (${tree.basePos.x}, ${tree.basePos.y}, ${tree.basePos.z})`);
        }
    }

    brain._skipTreeUntil = Date.now() + 75000;
    await closeOpenGates(bot);
    brain.updateLiveMetrics(bot);
    return choppedTrees;
}

export async function tradeWithFarmerVillagers(bot, brain) {
    await ensureInsideProperty(bot, brain);
    const villagers = Object.values(bot.entities || {}).filter((e) =>
        e?.position &&
        String(e.name || '').toLowerCase() === 'villager' &&
        isInsideProperty(e.position.x, e.position.z)
    );
    if (villagers.length === 0) {
        brain._skipTradeUntil = Date.now() + 180000;
        return 0;
    }

    const sellableCrops = new Set(['wheat', 'carrot', 'potato', 'beetroot', 'melon', 'pumpkin', 'sweet_berries', 'white_wool', 'sugar_cane']);
    const minKeep = { wheat: 8, carrot: 12, potato: 12, beetroot: 4 };
    let counts = world.getInventoryCounts(bot);
    let emeraldsEarned = 0;

    for (const vEnt of villagers.slice(0, 4)) {
        if (bot.interrupt_code) break;
        brain.setActiveTarget('tradeVillagers', vEnt.position, 'Checking best-rate Villager trades');
        if (!(await goToSmart(bot, vEnt.position, 2.5))) continue;
        try {
            const villager = await bot.openVillager(vEnt);
            const trades = (villager.trades || [])
                .map((tr, idx) => ({ tr, idx }))
                .filter(({ tr }) => tr && !tr.disabled && tr.inputItem1 && !tr.inputItem2 && tr.outputItem)
                .sort((a, b) => {
                    const ra = a.tr.inputItem1.count / Math.max(1, a.tr.outputItem.count || 1);
                    const rb = b.tr.inputItem1.count / Math.max(1, b.tr.outputItem.count || 1);
                    return ra - rb;
                });

            for (const { tr, idx } of trades) {
                if (tr.outputItem.name === 'emerald' && sellableCrops.has(tr.inputItem1.name)) {
                    const cropName = tr.inputItem1.name;
                    const have = counts[cropName] || 0;
                    const spare = have - (minKeep[cropName] || 8);
                    const maxUses = (tr.maximumNbTradeUses || 0) - (tr.nbTradeUses || 0);
                    const canDo = Math.min(maxUses, Math.floor(spare / tr.inputItem1.count), 4);
                    if (canDo >= 1) {
                        await bot.trade(villager, idx, canDo);
                        const gained = canDo * (tr.outputItem.count || 1);
                        emeraldsEarned += gained;
                        brain.state.stats.emeralds_earned = (brain.state.stats.emeralds_earned || 0) + gained;
                        counts = world.getInventoryCounts(bot);
                    }
                } else if (tr.inputItem1.name === 'emerald' && (tr.outputItem.name === 'golden_carrot' || tr.outputItem.name === 'lantern') && (counts.emerald || 0) >= 16 && (brain.countInventoryFood(bot) < 4)) {
                    const maxUses = (tr.maximumNbTradeUses || 0) - (tr.nbTradeUses || 0);
                    if (maxUses >= 1 && (counts.emerald || 0) >= tr.inputItem1.count) {
                        await bot.trade(villager, idx, 1);
                        counts = world.getInventoryCounts(bot);
                    }
                }
            }
            villager.close();
        } catch {}
    }

    // #7 Villager Auto-Breeding & Living House Auto-Drop (North Z:500..546 beds & villagers)
    const northBeds = brain.state.property.world_atlas?.north_village_zone?.beds || brain.state.property.beds?.length || 0;
    const northVillagers = Object.values(bot.entities || {}).filter((e) =>
        e?.position && String(e.name || '').toLowerCase() === 'villager' && e.position.z < 547 && isInsideProperty(e.position.x, e.position.z)
    );
    if (Date.now() >= (brain._skipVillagerBreedUntil || 0) && northBeds >= Math.max(4, northVillagers.length + 1)) {
        counts = world.getInventoryCounts(bot);
        const sharePick = (counts.bread || 0) >= 12 ? ['bread', 3] : ((counts.carrot || 0) >= 24 ? ['carrot', 12] : ((counts.potato || 0) >= 24 ? ['potato', 12] : null));
        if (sharePick) {
            const dropTarget = northVillagers[0]?.position || new Vec3(368, 121, 526);
            brain.setActiveTarget('tradeVillagers', dropTarget, 'Sharing surplus food in Villagers Living House');
            if (await goToSmart(bot, dropTarget, 2.8)) {
                const fItem = bot.inventory.items().find((i) => i.name === sharePick[0]);
                if (fItem) {
                    try {
                        await bot.lookAt(dropTarget.offset(0, 1.3, 0), true);
                        await bot.toss(fItem.type, null, Math.min(sharePick[1], fItem.count));
                        brain.state.stats.villagers_bred = (brain.state.stats.villagers_bred || 0) + 1;
                        brain._skipVillagerBreedUntil = Date.now() + 300000;
                        brain.recordSuccess('tradeVillagers', `Dropped ${Math.min(sharePick[1], fItem.count)} ${sharePick[0]} in Villagers Living House`);
                    } catch {}
                }
            }
        }
    }

    brain._skipTradeUntil = Date.now() + 180000;
    if (emeraldsEarned > 0) {
        brain.recordSuccess('tradeVillagers', `Best-rate villager trades completed (+${emeraldsEarned} emeralds)`);
    }
    brain.updateLiveMetrics(bot);
    return emeraldsEarned;
}

export async function placeSafetyTorches(bot, brain, maxPlace = 2) {
    await ensureInsideProperty(bot, brain);
    let torchItem = bot.inventory.items().find((i) => i.name === 'torch');
    if (!torchItem && (brain.state.property.chest_contents?.torch || 0) > 0) {
        const hc = brain.state.property.personal_home.chest || brain.state.property.chests?.[0];
        if (hc && await goToSmart(bot, new Vec3(...hc), 2.5)) {
            const blk = bot.blockAt(new Vec3(...hc));
            if (blk) await skills.takeFromChest(bot, 'torch', 8, blk);
            torchItem = bot.inventory.items().find((i) => i.name === 'torch');
        }
    }
    if (!torchItem) {
        brain._skipLightUntil = Date.now() + 240000;
        return 0;
    }

    const spots = bot.findBlocks({
        matching: (b) => b && (b.name === 'grass_block' || b.name === 'cobblestone' || b.name === 'stone' || b.name === 'stone_bricks' || b.name === 'oak_planks' || b.name === 'moss_block'),
        maxDistance: 28,
        count: 200,
    });
    const darkSpots = [];
    for (const sPos of spots) {
        if (!isInsideProperty(sPos.x, sPos.z, sPos.y) || brain.isSpotBlocked(sPos)) continue;
        const abv = bot.blockAt(sPos.offset(0, 1, 0));
        if (!abv || abv.name !== 'air') continue;
        const light = typeof bot.world?.getBlockLight === 'function' ? bot.world.getBlockLight(sPos.offset(0, 1, 0)) : 15;
        if (light === 0) darkSpots.push(sPos);
    }

    let placed = 0;
    for (const sp of darkSpots.slice(0, maxPlace)) {
        torchItem = bot.inventory.items().find((i) => i.name === 'torch');
        if (!torchItem) break;
        brain.setActiveTarget('lightPatrol', sp, `Lighting dark spot (${sp.x}, ${sp.y + 1}, ${sp.z})`);
        if (!(await goToSmart(bot, sp.offset(0, 1, 0), 2.8))) continue;
        const ground = bot.blockAt(sp);
        const abv = bot.blockAt(sp.offset(0, 1, 0));
        if (!ground || abv?.name !== 'air') continue;
        try {
            await bot.equip(torchItem, 'hand');
            await bot.placeBlock(ground, new Vec3(0, 1, 0));
            placed++;
            brain.state.stats.torches_placed = (brain.state.stats.torches_placed || 0) + 1;
        } catch {}
    }
    brain._skipLightUntil = Date.now() + 180000;
    if (placed > 0) brain.recordSuccess('placeSafetyTorches', `Placed ${placed} safety torches in dark spots`);
    brain.updateLiveMetrics(bot);
    return placed;
}

export async function equipSafetyGear(bot, brain) {
    await ensureInsideProperty(bot, brain);
    const tiers = ['netherite', 'diamond', 'iron', 'chainmail', 'golden', 'leather'];
    const axeTiers = ['netherite_axe', 'diamond_axe', 'iron_axe', 'stone_axe', 'golden_axe', 'wooden_axe'];
    const slots = [
        ['helmet', 'head', 5],
        ['chestplate', 'torso', 6],
        ['leggings', 'legs', 7],
        ['boots', 'feet', 8],
    ];
    let equipped = 0;

    // Walk toward home compound first so all house chests are loaded in range
    const homeVec = new Vec3(...PROPERTY_BOUNDS.home);
    if (bot.entity.position.distanceTo(homeVec) > 20) {
        await goToSmart(bot, homeVec, 3.0);
    }

    const scan = brain.scanProperty(bot, 48);
    const rawGearChests = (scan.chests.length > 0 ? scan.chests : brain.state.property.chests || [])
        .filter((c) => isInsideProperty(c[0], c[2]) && homeVec.distanceTo(new Vec3(...c)) <= 20);
    const homeChests = [];
    for (const c of rawGearChests) {
        if (homeChests.some((x) => x[1] === c[1] && Math.abs(x[0] - c[0]) + Math.abs(x[2] - c[2]) === 1)) continue;
        homeChests.push(c);
    }
    homeChests.splice(12);

    const hasSlotGear = (invIdx, suffix) => {
        const worn = bot.inventory.slots?.[invIdx];
        return worn && worn.name?.endsWith(suffix);
    };
    const needPiece = (piece, invIdx) => {
        const hasInv = tiers.some((t) => bot.inventory.items().some((i) => i.name === `${t}_${piece}`));
        return !hasInv && !hasSlotGear(invIdx, `_${piece}`);
    };
    const needShield = () => !bot.inventory.items().some((i) => i.name === 'shield') && bot.inventory.slots?.[45]?.name !== 'shield';
    const needAxe = () => !bot.inventory.items().some((i) => i.name.endsWith('_axe'));

    // Single-pass smart sweep across all house chests for armor, shield, and best axe
    if (slots.some(([p, , idx]) => needPiece(p, idx)) || needShield() || needAxe()) {
        for (const coords of homeChests) {
            if (bot.interrupt_code) break;
            if (!slots.some(([p, , idx]) => needPiece(p, idx)) && !needShield() && !needAxe()) break;
            const pos = new Vec3(...coords);
            if (brain.isSpotBlocked(pos)) continue;
            brain.setActiveTarget('equipGear', pos, `Checking chest (${pos.x}, ${pos.y}, ${pos.z}) for armor/axe/shield`);
            if (!(await goToSmart(bot, pos, 2.5))) continue;
            const blk = bot.blockAt(pos);
            if (!blk) continue;
            try {
                const chest = await bot.openContainer(blk);
                const cItems = chest.containerItems();
                const itemsMap = {};
                for (const ci of cItems) itemsMap[ci.name] = (itemsMap[ci.name] || 0) + ci.count;

                for (const [piece, , idx] of slots) {
                    if (!needPiece(piece, idx)) continue;
                    for (const t of tiers) {
                        const match = cItems.find((ci) => ci.name === `${t}_${piece}`);
                        if (match) {
                            try { await chest.withdraw(match.type, null, 1); } catch {}
                            break;
                        }
                    }
                }
                if (needShield()) {
                    const sh = cItems.find((ci) => ci.name === 'shield');
                    if (sh) { try { await chest.withdraw(sh.type, null, 1); } catch {} }
                }
                if (needAxe()) {
                    for (const axName of axeTiers) {
                        const ax = cItems.find((ci) => ci.name === axName);
                        if (ax) {
                            try { await chest.withdraw(ax.type, null, 1); } catch {}
                            break;
                        }
                    }
                }
                chest.close();
                brain.state.property.home_chests_map ??= {};
                brain.state.property.home_chests_map[posKey(pos)] = itemsMap;
            } catch {}
        }
    }

    for (const [piece, slotName] of slots) {
        let best = null;
        for (const t of tiers) {
            best = bot.inventory.items().find((i) => i.name === `${t}_${piece}`);
            if (best) break;
        }
        if (best) {
            try { await bot.equip(best, slotName); equipped++; } catch {}
        }
    }

    const shield = bot.inventory.items().find((i) => i.name === 'shield');
    if (shield) {
        try { await bot.equip(shield, 'off-hand'); equipped++; } catch {}
    }

    const axeHeld = bot.inventory.items().find((i) => i.name.endsWith('_axe'));
    brain._skipGearUntil = Date.now() + 240000;
    if (equipped > 0 || axeHeld) {
        brain.state.stats.gear_equipped = (brain.state.stats.gear_equipped || 0) + equipped;
        brain.recordSuccess('equipSafetyGear', `Equipped ${equipped} armor/shield pieces${axeHeld ? ` + holding ${axeHeld.name}` : ''}`);
    }
    brain.updateLiveMetrics(bot);
    return equipped;
}

export async function autoFishAtPond(bot, brain, maxCatch = 2) {
    await ensureInsideProperty(bot, brain);
    let rod = bot.inventory.items().find((i) => i.name === 'fishing_rod');
    if (!rod) {
        const hc = brain.state.property.personal_home.chest || brain.state.property.chests?.[0];
        if (hc && await goToSmart(bot, new Vec3(...hc), 2.5)) {
            const blk = bot.blockAt(new Vec3(...hc));
            if (blk) await skills.takeFromChest(bot, 'fishing_rod', 1, blk);
            rod = bot.inventory.items().find((i) => i.name === 'fishing_rod');
        }
    }
    if (!rod) {
        brain._skipFishUntil = Date.now() + 300000;
        return 0;
    }

    // Find a wide water pond (>= 6 adjacent water blocks) inside property, skipping 1-wide crop channels
    const waters = bot.findBlocks({ matching: (b) => b?.name === 'water', maxDistance: 36, count: 240 });
    let pondPos = null;
    for (const wp of waters) {
        if (!isInsideProperty(wp.x, wp.z)) continue;
        const above = bot.blockAt(wp.offset(0, 1, 0));
        if (!above || above.name !== 'air') continue;
        let poolCount = 0;
        for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
                if (bot.blockAt(wp.offset(dx, 0, dz))?.name === 'water') poolCount++;
            }
        }
        if (poolCount >= 7) { pondPos = wp; break; }
    }
    if (!pondPos) {
        brain._skipFishUntil = Date.now() + 240000;
        skills.log(bot, 'No wide fishing pond found inside property.');
        return 0;
    }

    brain.setActiveTarget('autoFish', pondPos, `Fishing at pond (${pondPos.x}, ${pondPos.y}, ${pondPos.z})`);
    if (!(await goToSmart(bot, pondPos.offset(0, 1, 0), 3.2))) {
        brain._skipFishUntil = Date.now() + 120000;
        return 0;
    }

    let caught = 0;
    for (let i = 0; i < maxCatch; i++) {
        if (bot.interrupt_code) break;
        rod = bot.inventory.items().find((i) => i.name === 'fishing_rod');
        if (!rod) break;
        try {
            await bot.equip(rod, 'hand');
            await bot.lookAt(pondPos.offset(0.5, 0.5, 0.5), true);
            await Promise.race([
                bot.fish(),
                new Promise((_, rej) => setTimeout(() => rej(new Error('fish_timeout')), 18000)),
            ]);
            caught++;
            brain.state.stats.fish_caught = (brain.state.stats.fish_caught || 0) + 1;
        } catch {
            try { bot.activateItem(); } catch {}
            break;
        }
    }

    await skills.pickupNearbyItems(bot, 5);
    brain._skipFishUntil = Date.now() + 240000;
    if (caught > 0) brain.recordSuccess('autoFish', `Caught ${caught} fish/loot at pond`);
    brain.updateLiveMetrics(bot);
    return caught;
}

async function ensureIronUtilityTool(bot, brain, toolName) {
    const needWaterBucket = toolName === 'water_bucket';
    const checkName = needWaterBucket ? 'water_bucket' : toolName;
    let held = bot.inventory.items().find((i) => i.name === checkName);
    if (held) return held;

    // 1. Single-pass deduplicated scan of home chests for existing tool OR iron_ingot
    const craftTarget = needWaterBucket ? 'bucket' : toolName;
    const reqIron = craftTarget === 'shears' ? 2 : 3;
    const homeVec = new Vec3(...PROPERTY_BOUNDS.home);
    const chestMap = brain.state.property.home_chests_map || {};
    const rawChests = (brain.state.property.chests || [])
        .filter((c) => isInsideProperty(c[0], c[2]) && homeVec.distanceTo(new Vec3(...c)) <= 22);
    const homeChests = [];
    for (const c of rawChests) {
        if (homeChests.some((x) => x[1] === c[1] && Math.abs(x[0] - c[0]) + Math.abs(x[2] - c[2]) === 1)) continue;
        homeChests.push(c);
    }
    homeChests.splice(6);

    const wantSearch = needWaterBucket ? ['water_bucket', 'bucket', 'iron_ingot'] : [toolName, 'iron_ingot'];
    let ironCount = bot.inventory.items().filter((i) => i.name === 'iron_ingot').reduce((s, i) => s + i.count, 0);
    for (const c of homeChests) {
        const pos = new Vec3(...c);
        const cmap = chestMap[posKey(pos)];
        if (cmap && !wantSearch.some((w) => (cmap[w] || 0) > 0)) continue;
        if (await goToSmart(bot, pos, 2.5)) {
            const blk = bot.blockAt(pos);
            if (blk) {
                for (const w of wantSearch) {
                    if (w === 'iron_ingot') {
                        if (ironCount < reqIron) await skills.takeFromChest(bot, 'iron_ingot', reqIron - ironCount, blk);
                    } else if (await skills.takeFromChest(bot, w, 1, blk)) {
                        break;
                    }
                }
            }
        }
        held = bot.inventory.items().find((i) => i.name === checkName);
        if (held) return held;
        ironCount = bot.inventory.items().filter((i) => i.name === 'iron_ingot').reduce((s, i) => s + i.count, 0);
        if ((needWaterBucket && bot.inventory.items().some((i) => i.name === 'bucket')) || ironCount >= reqIron) break;
    }

    // 2. If still missing, craft at home crafting table from iron_ingot (2 for shears, 3 for bucket)
    let haveBucket = needWaterBucket && bot.inventory.items().some((i) => i.name === 'bucket');
    if (!haveBucket && ironCount >= reqIron) {
        if (await craftAtHomeTable(bot, brain, craftTarget, 1)) {
            brain.state.stats.tools_crafted = (brain.state.stats.tools_crafted || 0) + 1;
            brain.state.stats.supplies_prestocked = (brain.state.stats.supplies_prestocked || 0) + 1;
            if (!needWaterBucket) return bot.inventory.items().find((i) => i.name === toolName) || null;
            haveBucket = bot.inventory.items().some((i) => i.name === 'bucket');
        }
    }

    // 3. Fill empty bucket from an infinite water pool (>= 2 adjacent water blocks so crop center holes aren't drained)
    if (needWaterBucket && haveBucket) {
        const waters = bot.findBlocks({ matching: (b) => b?.name === 'water', maxDistance: 44, count: 240 });
        let fillSpot = null;
        for (const wp of waters) {
            if (!isInsideProperty(wp.x, wp.z)) continue;
            const abv = bot.blockAt(wp.offset(0, 1, 0));
            if (!abv || abv.name !== 'air') continue;
            let adjWater = 0;
            for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
                if (bot.blockAt(wp.offset(dx, 0, dz))?.name === 'water') adjWater++;
            }
            if (adjWater >= 2) { fillSpot = wp; break; }
        }
        if (fillSpot && await goToSmart(bot, fillSpot.offset(0, 1, 0), 3.0)) {
            const emptyB = bot.inventory.items().find((i) => i.name === 'bucket');
            const waterBlk = bot.blockAt(fillSpot);
            if (emptyB && waterBlk) {
                try {
                    await bot.equip(emptyB, 'hand');
                    await bot.lookAt(fillSpot.offset(0.5, 0.5, 0.5), true);
                    await bot.activateItem();
                    await new Promise((r) => setTimeout(r, 350));
                } catch {}
            }
        }
        return bot.inventory.items().find((i) => i.name === 'water_bucket') || null;
    }

    return bot.inventory.items().find((i) => i.name === checkName) || null;
}

export async function hydrateDryFarmland(bot, brain) {
    await ensureInsideProperty(bot, brain);
    const farmlands = bot.findBlocks({
        matching: (b) => b?.name === 'farmland',
        maxDistance: 52,
        count: 1500,
    });
    const holeCandidates = [];
    const seen = new Set();

    for (const fPos of farmlands) {
        if (!isInsideProperty(fPos.x, fPos.z) || fPos.z < 547) continue;
        // Check cardinal neighbors for a dry irrigation center pit (air surrounded by >=3 farmland & solid floor)
        for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
            const p = fPos.offset(dx, 0, dz);
            const k = posKey(p);
            if (seen.has(k) || !isInsideProperty(p.x, p.z) || p.z < 547) continue;
            seen.add(k);
            const blk = bot.blockAt(p);
            const floor = bot.blockAt(p.offset(0, -1, 0));
            const abv = bot.blockAt(p.offset(0, 1, 0));
            if (!blk || blk.name !== 'air' || abv?.name !== 'air' || !floor || floor.boundingBox !== 'block') continue;
            let farmRim = 0;
            for (const [rx, rz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
                if (bot.blockAt(p.offset(rx, 0, rz))?.name === 'farmland') farmRim++;
            }
            if (farmRim >= 3) {
                holeCandidates.push(p);
            }
        }
    }

    if (holeCandidates.length === 0) {
        brain._skipHydrateUntil = Date.now() + 180000;
        skills.log(bot, 'All farm plot irrigation pits are properly hydrated (0 missing water centers).');
        return 0;
    }

    let bucket = await ensureIronUtilityTool(bot, brain, 'water_bucket');
    if (!bucket) {
        brain._skipHydrateUntil = Date.now() + 240000;
        skills.log(bot, `Found ${holeCandidates.length} dry irrigation pit(s), but no water_bucket or iron_ingot available.`);
        return 0;
    }

    let restored = 0;
    for (const hPos of holeCandidates.slice(0, 3)) {
        bucket = bot.inventory.items().find((i) => i.name === 'water_bucket');
        if (!bucket || bot.interrupt_code) break;
        brain.setActiveTarget('hydrateFarm', hPos, `Refilling farm water pit (${hPos.x}, ${hPos.y}, ${hPos.z})`);
        if (!(await goToSmart(bot, hPos.offset(0, 1, 0), 2.8))) continue;
        const floor = bot.blockAt(hPos.offset(0, -1, 0));
        if (!floor) continue;
        try {
            await bot.equip(bucket, 'hand');
            await bot.lookAt(hPos.offset(0.5, 0.2, 0.5), true);
            await bot.activateBlock(floor, new Vec3(0, 1, 0));
            for (let w = 0; w < 6; w++) {
                await new Promise((r) => setTimeout(r, 100));
                if (bot.blockAt(hPos)?.name === 'water') {
                    restored++;
                    brain.state.stats.water_restored = (brain.state.stats.water_restored || 0) + 1;
                    break;
                }
            }
        } catch {}
    }

    brain._skipHydrateUntil = Date.now() + 180000;
    if (restored > 0) {
        brain.recordSuccess('hydrateFarm', `Water-Bucket Healer restored ${restored} dry irrigation water pit(s)`);
    }
    brain.updateLiveMetrics(bot);
    return restored;
}

export async function proactiveSupplyRestock(bot, brain) {
    await ensureInsideProperty(bot, brain);
    let restocked = 0;

    // 1. Check active hoe durability proactively BEFORE it shatters in hand
    const hoes = bot.inventory.items().filter((i) => i.name.endsWith('_hoe'));
    const hasHealthyBackupHoe = hoes.some((h) => {
        if (typeof h.durabilityUsed !== 'number' || typeof h.maxDurability !== 'number') return true;
        return (h.maxDurability - h.durabilityUsed) > 12;
    });
    if (!hasHealthyBackupHoe) {
        const homeVec = new Vec3(...PROPERTY_BOUNDS.home);
        const homeChests = (brain.state.property.chests || []).filter((c) => isInsideProperty(c[0], c[2]) && homeVec.distanceTo(new Vec3(...c)) <= 20).slice(0, 8);
        for (const c of homeChests) {
            const pos = new Vec3(...c);
            const blk = bot.blockAt(pos);
            if (!blk) continue;
            const cMap = brain.state.property.home_chests_map?.[posKey(pos)];
            if (cMap && !['diamond_hoe', 'iron_hoe', 'stone_hoe', 'wooden_hoe'].some((hn) => (cMap[hn] || 0) > 0)) continue;
            if (await goToSmart(bot, pos, 2.5)) {
                for (const hn of ['iron_hoe', 'stone_hoe', 'wooden_hoe']) {
                    if (await skills.takeFromChest(bot, hn, 1, blk)) { restocked++; break; }
                }
                if (restocked > 0) break;
            }
        }
        if (restocked === 0) {
            const hasWood = bot.inventory.items().some((i) => Object.prototype.hasOwnProperty.call(LOG_TO_SAPLING, i.name) || i.name.endsWith('_planks'));
            if (!hasWood) await harvestTrees(bot, brain, 1);
            const logItem = bot.inventory.items().find((i) => Object.prototype.hasOwnProperty.call(LOG_TO_SAPLING, i.name));
            if (logItem) await craftAtHomeTable(bot, brain, logItem.name.replace('_log', '_planks'), Math.min(2, logItem.count));
            const stickCount = bot.inventory.items().filter((i) => i.name === 'stick').reduce((s, i) => s + i.count, 0);
            if (stickCount < 2) await craftAtHomeTable(bot, brain, 'stick', 1);
            const cobble = (world.getInventoryCounts(bot).cobblestone || 0) >= 2;
            const hoeTarget = cobble ? 'stone_hoe' : 'wooden_hoe';
            if (await craftAtHomeTable(bot, brain, hoeTarget, 1)) {
                brain.state.stats.tools_crafted = (brain.state.stats.tools_crafted || 0) + 1;
                brain.state.stats.supplies_prestocked = (brain.state.stats.supplies_prestocked || 0) + 1;
                restocked++;
            }
        }
    }

    // 2. Proactive Torch reserve: keep at least 4 torches stocked from coal/charcoal + stick
    const counts = world.getInventoryCounts(bot);
    if ((counts.torch || 0) < 4 && ((counts.coal || 0) + (counts.charcoal || 0)) >= 1) {
        if ((counts.stick || 0) < 1 && Object.keys(counts).some((k) => k.endsWith('_planks') && counts[k] >= 2)) {
            await craftAtHomeTable(bot, brain, 'stick', 1);
        }
        if ((world.getInventoryCounts(bot).stick || 0) >= 1) {
            if (await craftAtHomeTable(bot, brain, 'torch', 2)) {
                brain.state.stats.supplies_prestocked = (brain.state.stats.supplies_prestocked || 0) + 1;
                restocked++;
            }
        }
    }

    // 3. Proactive Iron Shears & Water Bucket reserve (within 32s total supply budget)
    const invNow = world.getInventoryCounts(bot);
    const supplyDeadline = Date.now() + 26000;
    if (Date.now() < supplyDeadline && !invNow.shears && !(brain.state.property.chest_contents?.shears > 0)) {
        if (await ensureIronUtilityTool(bot, brain, 'shears')) restocked++;
    }
    if (Date.now() < supplyDeadline && !invNow.water_bucket && !invNow.bucket && !(brain.state.property.chest_contents?.water_bucket > 0)) {
        if (await ensureIronUtilityTool(bot, brain, 'water_bucket')) restocked++;
    }

    brain._skipSupplyUntil = Date.now() + 180000;
    if (restocked > 0) {
        brain.recordSuccess('restockSupplies', `Proactive Supply Crafter pre-stocked ${restocked} tool/iron-gear/torch reserve(s)`);
    }
    brain.updateLiveMetrics(bot);
    return restocked;
}

export async function lockCompoundPerimeter(bot, brain) {
    await ensureInsideProperty(bot, brain);
    const checkpoints = [
        new Vec3(384, 121, 557), // Farmer Home
        new Vec3(368, 121, 526), // Villagers Living House
        new Vec3(316, 121, 526), // Trading Hall
        new Vec3(325, 121, 577), // Middle Animal Paddock
    ];
    let closedCount = 0;
    const lockDeadline = Date.now() + 34000;
    const handled = new Set();

    for (const cp of checkpoints) {
        if (bot.interrupt_code || Date.now() > lockDeadline) break;
        if (bot.entity.position.distanceTo(cp) > 22) {
            brain.setActiveTarget('lockPerimeter', cp, `Perimeter Check (${cp.x}, ${cp.y}, ${cp.z})`);
            await goToSmart(bot, cp, 6.0);
        }
        const openBlocks = bot.findBlocks({
            matching: (b) => {
                if (!b) return false;
                if (b.name.endsWith('_fence_gate')) return b.getProperties?.().open === true;
                if (b.name.endsWith('_door')) return b.getProperties?.().open === true && b.getProperties?.().half !== 'upper';
                return false;
            },
            maxDistance: 24,
            count: 24,
        });

        for (const bp of openBlocks) {
            if (bot.interrupt_code || Date.now() > lockDeadline) break;
            if (!isInsideProperty(bp.x, bp.z, bp.y)) continue;
            const k = posKey(bp);
            if (handled.has(k)) continue;
            handled.add(k);

            if (bot.entity.position.distanceTo(bp.offset(0.5, 0.5, 0.5)) > 3.2) {
                await goToSmart(bot, bp, 2.5);
            }
            // Step out if standing directly inside the gate/doorway before toggling shut
            if (Math.floor(bot.entity.position.x) === bp.x && Math.floor(bot.entity.position.z) === bp.z) {
                for (const [sx, sz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
                    const c = bot.blockAt(bp.offset(sx, 0, sz));
                    const f = bot.blockAt(bp.offset(sx, -1, sz));
                    if (c?.name === 'air' && f?.boundingBox === 'block') {
                        await skills.goToPosition(bot, bp.x + sx + 0.5, bp.y, bp.z + sz + 0.5, 0.6);
                        break;
                    }
                }
            }
            const blk = bot.blockAt(bp);
            if (!blk || blk.getProperties?.().open !== true) continue;
            try {
                await bot.lookAt(bp.offset(0.5, 0.5, 0.5), true);
                await bot.activateBlock(blk);
                for (let w = 0; w < 5; w++) {
                    await new Promise((r) => setTimeout(r, 100));
                    if (bot.blockAt(bp)?.getProperties?.().open === false) {
                        closedCount++;
                        brain.state.stats.gates_locked = (brain.state.stats.gates_locked || 0) + 1;
                        break;
                    }
                }
            } catch {}
        }
    }

    brain._skipPerimeterLockUntil = Date.now() + 180000;
    if (closedCount > 0) {
        brain.recordSuccess('lockPerimeter', `Night Perimeter Lock closed ${closedCount} open door(s)/fence_gate(s)`);
    } else {
        skills.log(bot, 'Night Perimeter Lock complete: all Trading Hall, Living House, and pen gates already closed.');
    }
    brain.updateLiveMetrics(bot);
    return closedCount;
}

export async function consolidateHomeChests(bot, brain) {
    await ensureInsideProperty(bot, brain);
    const chestMap = brain.state.property.home_chests_map || {};
    const slotMap = brain.state.property.chest_slots_map || {};
    const keys = Object.keys(chestMap);
    if (keys.length < 2) {
        brain._skipConsolidateUntil = Date.now() + 180000;
        return 0;
    }

    // Deduplicate double chests cleanly before analyzing split stacks
    const uniqueKeys = [];
    for (const k of keys) {
        const [x, y, z] = k.split(',').map(Number);
        if (!isInsideProperty(x, z)) continue;
        if (uniqueKeys.some((uk) => {
            const [ux, uy, uz] = uk.split(',').map(Number);
            return uy === y && Math.abs(ux - x) + Math.abs(uz - z) === 1;
        })) continue;
        uniqueKeys.push(k);
    }

    const consolidatableItems = ['wheat', 'carrot', 'potato', 'wheat_seeds', 'beetroot_seeds', 'sugar_cane', 'oak_log', 'bone_meal', 'bread', 'baked_potato', 'oak_sapling', 'emerald'];
    const mergePlans = [];
    for (const itemName of consolidatableItems) {
        const holders = uniqueKeys
            .filter((k) => (chestMap[k]?.[itemName] || 0) > 0 && (chestMap[k]?.[itemName] || 0) < 64)
            .map((k) => ({ key: k, count: chestMap[k][itemName], slots: slotMap[k] || { used: 0, total: 27 } }));
        if (holders.length >= 2) {
            holders.sort((a, b) => a.count - b.count);
            const src = holders[0];
            const dst = holders.find((h) => h.key !== src.key && (h.slots.used < h.slots.total || h.count + src.count <= 64));
            if (dst && src.count + dst.count <= 64) {
                mergePlans.push({ itemName, srcKey: src.key, dstKey: dst.key, amt: src.count });
            }
        }
    }

    if (mergePlans.length === 0) {
        brain._skipConsolidateUntil = Date.now() + 300000;
        skills.log(bot, 'All home chests are cleanly consolidated (no split partial stacks to merge).');
        return 0;
    }

    let mergedCount = 0;
    const deadline = Date.now() + 28000;
    for (const plan of mergePlans.slice(0, 4)) {
        if (bot.interrupt_code || Date.now() > deadline) break;
        const srcPos = new Vec3(...plan.srcKey.split(',').map(Number));
        const dstPos = new Vec3(...plan.dstKey.split(',').map(Number));
        brain.setActiveTarget('consolidateChests', srcPos, `Merging ${plan.amt} ${plan.itemName} across home chests`);
        if (!(await goToSmart(bot, srcPos, 2.5))) continue;
        const srcBlk = bot.blockAt(srcPos);
        if (!srcBlk) continue;
        const took = await skills.takeFromChest(bot, plan.itemName, plan.amt, srcBlk);
        if (!took) continue;
        if (!(await goToSmart(bot, dstPos, 2.5))) continue;
        const dstBlk = bot.blockAt(dstPos);
        if (!dstBlk) continue;
        if (await skills.putInChest(bot, plan.itemName, plan.amt, dstBlk)) {
            mergedCount += plan.amt;
            brain.state.stats.chests_consolidated = (brain.state.stats.chests_consolidated || 0) + 1;
            chestMap[plan.srcKey][plan.itemName] = Math.max(0, (chestMap[plan.srcKey][plan.itemName] || 0) - plan.amt);
            if (chestMap[plan.srcKey][plan.itemName] === 0) delete chestMap[plan.srcKey][plan.itemName];
            chestMap[plan.dstKey][plan.itemName] = (chestMap[plan.dstKey][plan.itemName] || 0) + plan.amt;
        }
    }

    brain._skipConsolidateUntil = Date.now() + 300000;
    if (mergedCount > 0) {
        brain.recordSuccess('consolidateChests', `Cross-Chest Auto-Consolidation merged ${mergedCount} split items cleanly`);
    }
    brain.updateLiveMetrics(bot);
    return mergedCount;
}

export async function defendFarmCompound(bot, brain) {
    await ensureInsideProperty(bot, brain);
    brain.refreshLiveRadar(bot);
    const threats = brain.state.live.nearby_threats || [];
    if (threats.length === 0) {
        brain._skipDefendUntil = Date.now() + 12000;
        return false;
    }

    const creeper = threats.find((t) => t.name === 'creeper' && t.dist <= 13);
    if (creeper) {
        if (Date.now() - (brain._lastCreeperAlertAt || 0) > 45000) {
            brain._lastCreeperAlertAt = Date.now();
            const alertMsg = `ALERT: Creeper spotted near farm at (${creeper.pos.join(', ')})! Keeping safe distance to protect crops.`;
            brain.addBrainEvent('warning', alertMsg);
            try { bot.chat(alertMsg); } catch {}
        }
        const [hx, hy, hz] = PROPERTY_BOUNDS.home;
        await skills.goToPosition(bot, hx + 0.5, hy, hz + 0.5, 2.2);
        brain._skipDefendUntil = Date.now() + 8000;
        return false;
    }

    // Shield + Iron Axe active defense against single melee/ranged farm intruder when healthy (HP >= 13)
    const primary = threats.find((t) => t.dist <= 9);
    const axeItem = bot.inventory.items().find((i) => i.name.endsWith('_axe'));
    if (!primary || (bot.health ?? 20) < 13 || threats.length >= 3 || !axeItem) {
        const [hx, hy, hz] = PROPERTY_BOUNDS.home;
        await skills.goToPosition(bot, hx + 0.5, hy, hz + 0.5, 2.2);
        brain._skipDefendUntil = Date.now() + 8000;
        return false;
    }

    const targetEnt = Object.values(bot.entities || {}).find((e) =>
        e?.position &&
        String(e.name || '').toLowerCase() === primary.name &&
        bot.entity.position.distanceTo(e.position) <= 10
    );
    if (!targetEnt) return false;

    const shield = bot.inventory.items().find((i) => i.name === 'shield');
    if (shield) {
        try { await bot.equip(shield, 'off-hand'); } catch {}
    }
    try { await bot.equip(axeItem, 'hand'); } catch {}

    brain.setActiveTarget('defendCompound', targetEnt.position, `Defending farm against ${primary.name} with shield + ${axeItem.name}`);
    try {
        await Promise.race([
            skills.attackEntity(bot, targetEnt, true),
            new Promise((r) => setTimeout(r, 14000)),
        ]);
        await skills.pickupNearbyItems(bot, 5);
        brain.state.stats.mobs_defeated = (brain.state.stats.mobs_defeated || 0) + 1;
        brain.recordSuccess('defendCompound', `Protected compound from ${primary.name} (${axeItem.name} + shield)`);
        brain._skipDefendUntil = Date.now() + 8000;
        brain.updateLiveMetrics(bot);
        return true;
    } catch {
        const [hx, hy, hz] = PROPERTY_BOUNDS.home;
        await skills.goToPosition(bot, hx + 0.5, hy, hz + 0.5, 2.2);
        brain._skipDefendUntil = Date.now() + 10000;
        return false;
    }
}

export async function unstickAndClimb(bot, brain) {
    if (!bot?.entity) return false;
    const pos = bot.entity.position;
    try {
        bot.setControlState('jump', true);
        bot.setControlState('forward', true);
        bot.setControlState(Math.random() < 0.5 ? 'left' : 'right', true);
        await new Promise((r) => setTimeout(r, 750));
    } finally {
        bot.clearControlStates();
    }
    const [hx, hy, hz] = PROPERTY_BOUNDS.home;
    if (pos.y < 120 || !isInsideProperty(pos.x, pos.z)) {
        await skills.goToPosition(bot, hx + 0.5, hy, hz + 0.5, 3.0);
    }
    brain._stuckCycles = 0;
    brain.recordSuccess('unstick', `Freed from pit/obstacle near (${Math.floor(pos.x)}, ${Math.floor(pos.y)}, ${Math.floor(pos.z)})`);
    return true;
}

export async function compostExcessSeeds(bot, brain, maxFeed = 24) {
    await ensureInsideProperty(bot, brain);
    const seedNames = ['wheat_seeds', 'beetroot_seeds'];
    const seedItem = bot.inventory.items().find((i) => seedNames.includes(i.name) && i.count > 96);
    if (!seedItem) {
        brain._skipCompostUntil = Date.now() + 45000;
        return false;
    }
    const composter = world.getNearestBlockWhere(bot, (b) => b?.name === 'composter' && isInsideProperty(b.position.x, b.position.z), 44);
    if (!composter) {
        brain._skipCompostUntil = Date.now() + 90000;
        return false;
    }
    brain.setActiveTarget('compostSeeds', composter.position, `Composting excess ${seedItem.name} for bone_meal`);
    const ok = await goToSmart(bot, composter.position, 2.5);
    if (!ok) {
        brain._skipCompostUntil = Date.now() + 30000;
        return false;
    }
    let fed = 0;
    const toFeed = Math.min(maxFeed, seedItem.count - 64);
    for (let i = 0; i < toFeed; i++) {
        const cur = bot.inventory.items().find((it) => it.name === seedItem.name);
        if (!cur || cur.count <= 64) break;
        try {
            await bot.equip(cur, 'hand');
            await bot.activateBlock(composter);
            fed++;
            await new Promise((r) => setTimeout(r, 140));
        } catch {
            break;
        }
    }
    await skills.pickupNearbyItems(bot, 4);
    brain._skipCompostUntil = Date.now() + 40000;
    if (fed > 0) {
        brain.recordSuccess('compostSeeds', `Composted ${fed} excess ${seedItem.name} into bone_meal`);
        brain.updateLiveMetrics(bot);
        return true;
    }
    return false;
}

export async function parseNaturalOwnerChat(agent, source, message) {
    const brain = agent?.farmer_brain;
    if (!brain || !message) return null;
    const raw = String(message).trim();
    const low = raw.toLowerCase();

    // Require either mention of farmer/bot or clear direct imperative
    const itemAliases = {
        potato: 'potato', alu: 'potato',
        carrot: 'carrot', gajor: 'carrot',
        wheat: 'wheat', gom: 'wheat',
        bread: 'bread', ruti: 'bread',
        baked_potato: 'baked_potato',
        emerald: 'emerald', emeralds: 'emerald',
        oak_log: 'oak_log', wood: 'oak_log', kath: 'oak_log', log: 'oak_log',
        bone_meal: 'bone_meal', sar: 'bone_meal', bonemeal: 'bone_meal',
        wool: 'white_wool', egg: 'egg', fish: 'cod', cod: 'cod', salmon: 'salmon',
    };

    const numMatch = low.match(/\b(\d{1,3})\b/);
    const reqAmt = numMatch ? Math.min(64, Math.max(1, Number(numMatch[1]))) : 16;

    if (/\b(pause|thamo|wait|stop)\b/.test(low) && /\b(farmer|bot|ai|bhai|tumi)?\b/.test(low)) {
        await executeCommand(agent, buildCommand('!pauseFarmer', {}));
        brain.state.stats.chat_commands = (brain.state.stats.chat_commands || 0) + 1;
        return 'Thik ache, ami pause korlam!';
    }
    if (/\b(resume|cholo|start|suru)\b/.test(low)) {
        await executeCommand(agent, buildCommand('!resumeFarmer', {}));
        brain.state.stats.chat_commands = (brain.state.stats.chat_commands || 0) + 1;
        return 'Eco-Brain abar chalu korlam!';
    }
    if (/\b(ghar|home|bari)\b/.test(low) && /\b(ja|go|aso|return)\b/.test(low)) {
        brain.state.stats.chat_commands = (brain.state.stats.chat_commands || 0) + 1;
        await executeCommand(agent, buildCommand('!goTo', { target: { block_loc: PROPERTY_BOUNDS.home }, closeness: 2 }));
        return 'Bari (384, 121, 557)-e jacchi!';
    }
    if (/\b(gach|tree|orchard|kath kato)\b/.test(low)) {
        brain.state.stats.chat_commands = (brain.state.stats.chat_commands || 0) + 1;
        await executeCommand(agent, buildCommand('!harvestTrees', {}));
        return 'Side orchard theke gach kete sapling lagiye dicchi!';
    }
    if (/\b(bone ?meal|sar)\b/.test(low) && !/\b(de|dao|give)\b/.test(low)) {
        brain.state.stats.chat_commands = (brain.state.stats.chat_commands || 0) + 1;
        await executeCommand(agent, buildCommand('!useBoneMeal', {}));
        return 'Fosol-e bone meal chitiye dicchi!';
    }
    if (/\b(fish|mach)\b/.test(low) && /\b(dhor|catch|go|maro)\b/.test(low)) {
        brain.state.stats.chat_commands = (brain.state.stats.chat_commands || 0) + 1;
        await executeCommand(agent, buildCommand('!autoFish', {}));
        return 'Pukure mach dhorchi!';
    }
    if (/\b(trade|villager|emerald)\b/.test(low) && !/\b(de|dao|give)\b/.test(low)) {
        brain.state.stats.chat_commands = (brain.state.stats.chat_commands || 0) + 1;
        await executeCommand(agent, buildCommand('!tradeVillagers', {}));
        return 'Villager-der sathe best-rate emerald trade korchi!';
    }
    if (/\b(full scan|scan|atlas)\b/.test(low)) {
        brain.state.stats.chat_commands = (brain.state.stats.chat_commands || 0) + 1;
        await executeCommand(agent, buildCommand('!scanFullProperty', {}));
        return 'Puro area ghure scan kore data save korchi!';
    }
    if (/\b(torch|light|alo)\b/.test(low)) {
        brain.state.stats.chat_commands = (brain.state.stats.chat_commands || 0) + 1;
        await executeCommand(agent, buildCommand('!lightPatrol', {}));
        return 'Ondhokar jaygay torch lagiye dicchi!';
    }
    if (/\b(store|chest|vault|rakho)\b/.test(low)) {
        brain.state.stats.chat_commands = (brain.state.stats.chat_commands || 0) + 1;
        await executeCommand(agent, buildCommand('!storeFarmSurplus', {}));
        return 'Barti mal chest-e sorted vabe rakhchi!';
    }
    if (/\b(armor|armour|shield|shild|gear|axe|axwe|pore|equip)\b/.test(low)) {
        brain.state.stats.chat_commands = (brain.state.stats.chat_commands || 0) + 1;
        await executeCommand(agent, buildCommand('!equipGear', {}));
        return 'House chest theke armor, shield ar axe khuje pore nicchi!';
    }
    if (/\b(sleep|ghuma|bed)\b/.test(low)) {
        brain.state.stats.chat_commands = (brain.state.stats.chat_commands || 0) + 1;
        await executeCommand(agent, buildCommand('!farmerSleep', {}));
        return 'Ghumer somoy hole bichanay jacchi!';
    }
    if (/\b(water|pani|jol|hydrate)\b/.test(low)) {
        brain.state.stats.chat_commands = (brain.state.stats.chat_commands || 0) + 1;
        await executeCommand(agent, buildCommand('!hydrateFarm', {}));
        return 'Farm-er shukno pani gorto check kore jol bhore dicchi!';
    }
    if (/\b(defend|zombie|skeleton|creeper|fight|raksha)\b/.test(low)) {
        brain.state.stats.chat_commands = (brain.state.stats.chat_commands || 0) + 1;
        await executeCommand(agent, buildCommand('!defendCompound', {}));
        return 'Shield ar axe niye farm compound defend korchi!';
    }
    if (/\b(supply|backup|hoe|restock)\b/.test(low)) {
        brain.state.stats.chat_commands = (brain.state.stats.chat_commands || 0) + 1;
        await executeCommand(agent, buildCommand('!restockSupplies', {}));
        return 'Backup hoe ar torch agebhage toiri rakhchi!';
    }
    if (/\b(lock|door|gate|dorja)\b/.test(low)) {
        brain.state.stats.chat_commands = (brain.state.stats.chat_commands || 0) + 1;
        await executeCommand(agent, buildCommand('!lockPerimeter', {}));
        return 'Trading Hall, Living House ar pen-er khola dorja-gate lock kore dicchi!';
    }
    if (/\b(consolidate|merge|guchao|sort)\b/.test(low)) {
        brain.state.stats.chat_commands = (brain.state.stats.chat_commands || 0) + 1;
        await executeCommand(agent, buildCommand('!consolidateChests', {}));
        return 'Alada chest-e choriye thaka mal ekotre guche rakhchi!';
    }

    // Delivery directive: "32 potato de" / "emerald dao" / "give bread"
    if (/\b(de|dao|give|deliver|drop|ane|ano)\b/.test(low)) {
        const matchedAlias = Object.keys(itemAliases).find((k) => new RegExp(`\\b${k}\\b`, 'i').test(low));
        if (matchedAlias) {
            brain.state.stats.chat_commands = (brain.state.stats.chat_commands || 0) + 1;
            const targetItem = itemAliases[matchedAlias];
            await deliverToOwner(agent.bot, brain, targetItem, reqAmt, source);
            return `${source}, ${reqAmt}x ${targetItem} diye dilam!`;
        }
    }
    return null;
}

export async function deliverToOwner(bot, brain, itemName = null, amount = 16, playerName = 'SOUMYA-2011') {
    await ensureInsideProperty(bot, brain);
    const players = Object.values(bot.entities || {}).filter((e) => e?.type === 'player' && e !== bot.entity && e.position);
    const owner = players.find((p) => String(p.username || p.name || '').toLowerCase() === String(playerName).toLowerCase()) ||
                  players.find((p) => bot.entity.position.distanceTo(p.position) <= 48);
    if (!owner) {
        skills.log(bot, `Owner (${playerName}) is not nearby for delivery.`);
        return false;
    }

    const targets = itemName ? [itemName] : ['emerald', 'bread', 'baked_potato', 'wheat', 'oak_log', 'bone_meal'];
    let itemToGive = bot.inventory.items().find((i) => targets.includes(i.name));
    if (!itemToGive) {
        const hc = brain.state.property.personal_home.chest || brain.state.property.chests?.[0];
        if (hc && await goToSmart(bot, new Vec3(...hc), 2.5)) {
            const blk = bot.blockAt(new Vec3(...hc));
            if (blk) {
                for (const tn of targets) {
                    if (await skills.takeFromChest(bot, tn, amount, blk)) break;
                }
            }
            itemToGive = bot.inventory.items().find((i) => targets.includes(i.name));
        }
    }
    if (!itemToGive) {
        skills.log(bot, 'No requested delivery item found in inventory or house chest.');
        return false;
    }

    // Walk toward owner safely inside property bounds
    const [cx, cz] = clampToProperty(owner.position.x, owner.position.z);
    brain.setActiveTarget('deliverToOwner', [cx, owner.position.y, cz], `Delivering ${itemToGive.name} to ${owner.username || playerName}`);
    await goToSmart(bot, new Vec3(cx, owner.position.y, cz), 2.8);
    if (!owner?.position || bot.entity.position.distanceTo(owner.position) > 10) {
        skills.log(bot, 'Owner moved too far away before delivery toss.');
        return false;
    }
    try {
        await bot.lookAt(owner.position.offset(0, 1.3, 0), true);
        await bot.toss(itemToGive.type, null, Math.min(amount, itemToGive.count));
        brain.state.stats.deliveries_done = (brain.state.stats.deliveries_done || 0) + 1;
        brain.recordSuccess('deliverToOwner', `Delivered ${Math.min(amount, itemToGive.count)} ${itemToGive.name} to ${owner.username || playerName}`);
        brain.updateLiveMetrics(bot);
        return true;
    } catch {
        return false;
    }
}

export async function fullPropertyTourScan(bot, brain) {
    await ensureInsideProperty(bot, brain);
    const waypoints = [
        [384, 121, 558, 'Farmer Houses Hub'],
        [372, 121, 550, 'North Gate & Villagers Living House Edge'],
        [368, 121, 526, 'Villagers Living House'],
        [325, 121, 550, 'North Center Wall & Trading Hall Edge'],
        [316, 121, 526, 'Trading Hall & Green Dome'],
        [352, 121, 577, 'East-Center Crop Plots'],
        [325, 121, 577, 'Middle Animal Paddocks'],
        [302, 121, 577, 'West Crop Plots'],
        [288, 121, 560, 'Side Orchard North'],
        [288, 121, 594, 'Side Orchard South'],
    ];

    const stationSets = {
        beds: new Map(),
        chests: new Map(),
        crafting_tables: new Map(),
        furnaces: new Map(),
        composters: new Map(),
        workstations: new Map(),
        gates: new Map(),
    };
    const workstationBlocks = new Set([
        'lectern', 'loom', 'smithing_table', 'stonecutter', 'blast_furnace',
        'smoker', 'cartography_table', 'fletching_table', 'brewing_stand', 'grindstone', 'bell',
    ]);
    const seenCrops = new Map();
    const seenEmpty = new Set();
    const seenTrees = new Map();
    const seenEntities = new Map();

    for (const [wx, wy, wz, label] of waypoints) {
        if (bot.interrupt_code) break;
        brain.setActiveTarget('scanFullProperty', [wx, wy, wz], `Grand Scan: ${label}`);
        try {
            await Promise.race([
                goToSmart(bot, new Vec3(wx, wy, wz), 3.5),
                new Promise((r) => setTimeout(r, 11000)),
            ]);
        } catch {}
        await new Promise((r) => setTimeout(r, 350));
        await closeOpenGates(bot);

        const blocks = bot.findBlocks({
            matching: (b) => {
                if (!b) return false;
                return b.name.includes('bed') || b.name === 'chest' || b.name === 'trapped_chest' || b.name === 'barrel' ||
                    b.name === 'crafting_table' || b.name === 'furnace' || b.name === 'composter' ||
                    workstationBlocks.has(b.name) || b.name.endsWith('_fence_gate') || b.name === 'farmland' ||
                    ALLOWED_CROPS.has(b.name) || Object.prototype.hasOwnProperty.call(LOG_TO_SAPLING, b.name);
            },
            maxDistance: 56,
            count: 2500,
        });

        for (const pos of blocks) {
            if (!isInsideProperty(pos.x, pos.z, pos.y)) continue;
            const blk = bot.blockAt(pos);
            if (!blk) continue;
            const k = `${pos.x},${pos.y},${pos.z}`;
            const coords = [pos.x, pos.y, pos.z];

            if (blk.name.includes('bed')) stationSets.beds.set(k, coords);
            else if (blk.name === 'chest' || blk.name === 'trapped_chest' || blk.name === 'barrel') stationSets.chests.set(k, coords);
            else if (blk.name === 'crafting_table') stationSets.crafting_tables.set(k, coords);
            else if (blk.name === 'furnace') stationSets.furnaces.set(k, coords);
            else if (blk.name === 'composter') stationSets.composters.set(k, coords);
            else if (workstationBlocks.has(blk.name)) stationSets.workstations.set(k, { name: blk.name, pos: coords });
            else if (blk.name.endsWith('_fence_gate')) stationSets.gates.set(k, coords);
            else if (blk.name === 'farmland') {
                const abv = bot.blockAt(pos.offset(0, 1, 0));
                if (abv?.name === 'air') seenEmpty.add(k);
            } else if (ALLOWED_CROPS.has(blk.name)) {
                seenCrops.set(k, blk.name);
                if (CROP_TO_SEED[blk.name]) {
                    brain.state.property.plot_crops[`${pos.x},${pos.z}`] = CROP_TO_SEED[blk.name];
                }
            } else if (pos.z >= 549 && Object.prototype.hasOwnProperty.call(LOG_TO_SAPLING, blk.name)) {
                const below = bot.blockAt(pos.offset(0, -1, 0));
                if (below && TREE_SOIL_BLOCKS.has(below.name) && !isProtectedStructureNeighbor(bot, pos)) {
                    seenTrees.set(k, { pos: coords, log: blk.name, sapling: LOG_TO_SAPLING[blk.name] });
                }
            }
        }

        for (const ent of Object.values(bot.entities || {})) {
            if (!ent?.position || ent === bot.entity) continue;
            if (!isInsideProperty(ent.position.x, ent.position.z)) continue;
            const ename = String(ent.name || '').toLowerCase();
            if (['cow', 'mooshroom', 'sheep', 'pig', 'chicken', 'goat', 'rabbit', 'villager', 'iron_golem'].includes(ename)) {
                seenEntities.set(ent.id, {
                    name: ename,
                    pos: [Math.round(ent.position.x), Math.round(ent.position.y), Math.round(ent.position.z)],
                });
            }
        }
    }

    const cropTotals = {};
    for (const cName of seenCrops.values()) cropTotals[cName] = (cropTotals[cName] || 0) + 1;
    const entityTotals = {};
    const northEntityTotals = {};
    for (const e of seenEntities.values()) {
        entityTotals[e.name] = (entityTotals[e.name] || 0) + 1;
        if (e.pos[2] < 547) northEntityTotals[e.name] = (northEntityTotals[e.name] || 0) + 1;
    }
    const northBeds = [...stationSets.beds.values()].filter((c) => c[2] < 547).length;
    const northChests = [...stationSets.chests.values()].filter((c) => c[2] < 547).length;
    const northWorkstations = [...stationSets.workstations.values()].filter((w) => w.pos[2] < 547).length;

    const farmerZoneBeds = sortByHomeDistance([...stationSets.beds.values()].filter((c) => c[2] >= 547));
    const farmerZoneChests = sortByHomeDistance([...stationSets.chests.values()].filter((c) => c[2] >= 547));
    brain.state.property.beds = farmerZoneBeds.length > 0 ? farmerZoneBeds : sortByHomeDistance([...stationSets.beds.values()]);
    brain.state.property.chests = farmerZoneChests.length > 0 ? farmerZoneChests : sortByHomeDistance([...stationSets.chests.values()]);
    brain.state.property.crafting_tables = sortByHomeDistance([...stationSets.crafting_tables.values()]);
    brain.state.property.furnaces = sortByHomeDistance([...stationSets.furnaces.values()]);
    brain.state.property.world_atlas = {
        scanned_at: new Date().toISOString(),
        bounds: brain.state.property.bounds,
        stations: {
            beds_total: stationSets.beds.size,
            chests_total: stationSets.chests.size,
            crafting_tables: brain.state.property.crafting_tables.length,
            furnaces: brain.state.property.furnaces.length,
            composters: stationSets.composters.size,
            villager_workstations: stationSets.workstations.size,
            fence_gates: stationSets.gates.size,
            composter_coords: [...stationSets.composters.values()],
        },
        north_village_zone: {
            bounds_z: '500..546',
            beds: northBeds,
            chests: northChests,
            workstations: northWorkstations,
            entities: northEntityTotals,
        },
        crops: cropTotals,
        empty_farmland: seenEmpty.size,
        orchard_trees: [...seenTrees.values()],
        animals_and_villagers: entityTotals,
    };

    brain._skipTourUntil = Date.now() + 1800000;
    brain.recordSuccess('fullPropertyTourScan', `Full atlas built: ${seenCrops.size} crops, ${seenTrees.size} orchard trees, ${stationSets.chests.size} chests, ${seenEntities.size} animals/villagers`);
    brain.save(true);
    brain.updateLiveMetrics(bot);
    return brain.state.property.world_atlas;
}

export async function runSmartCycleStep(agent) {
    const bot = agent.bot;
    const brain = agent.farmer_brain;
    if (!bot?.entity || !brain) return false;

    if (!bot._clearLagHooked) {
        bot._clearLagHooked = true;
        bot.on('messagestr', (msg) => {
            const text = String(msg || '');
            if (/clearlag/i.test(text) && /cleared in\s*(30|15|10|5|4|3|2|1)\b/i.test(text)) {
                brain._urgentClearLagUntil = Date.now() + 25000;
            }
        });
    }

    brain.refreshLiveRadar(bot);
    const l = brain.state.live;
    if (l.paused) {
        brain.updateLiveMetrics(bot);
        return true;
    }

    // Detect pit-fall or stuck cycles when awake
    const curPos = bot.entity.position;
    if (brain._lastPos && l.cycle !== 'NIGHT') {
        const moved = curPos.distanceTo(brain._lastPos);
        brain._stuckCycles = moved < 0.35 ? (brain._stuckCycles || 0) + 1 : 0;
    } else {
        brain._stuckCycles = 0;
    }
    brain._lastPos = curPos.clone();

    let cmd = null;
    let params = {};
    let thought = '';

    if (curPos.y < 119 || (brain._stuckCycles || 0) >= 3) {
        await unstickAndClimb(bot, brain);
        brain.updateLiveMetrics(bot);
        return true;
    } else if (((l.hunger ?? 20) < 18 || (l.health ?? 20) < 15) && (l.food_reserve ?? 0) > 0 && (l.hunger ?? 20) < 20) {
        cmd = '!farmerEat';
        thought = `Vitals check (HP ${l.health}/20, Hunger ${l.hunger}/20), eating from food reserve.`;
    } else if (!l.inside_boundary) {
        cmd = '!goTo';
        params = { target: { block_loc: PROPERTY_BOUNDS.home }, closeness: 2 };
        thought = 'Detected outside property boundary, returning to home (384, 121, 557).';
    } else if ((l.nearby_threats?.[0]?.dist ?? 99) <= 8 && Date.now() >= (brain._skipDefendUntil || 0)) {
        cmd = '!defendCompound';
        thought = `Hostile ${l.nearby_threats[0].name} detected within ${l.nearby_threats[0].dist}m; engaging Shield-Guard / Creeper safety response.`;
    } else if (Date.now() < (brain._urgentClearLagUntil || 0) && (l.dropped_items ?? 0) >= 1) {
        cmd = '!patrolFarm';
        brain._urgentClearLagUntil = 0;
        thought = `Urgent ClearLag Alert: rescuing ${l.dropped_items} dropped item(s) before wipe!`;
    } else if (l.cycle === 'NIGHT' && Date.now() >= (brain._skipPerimeterLockUntil || 0)) {
        cmd = '!lockPerimeter';
        thought = 'Nighttime perimeter guard: securing Trading Hall, Living House doors, and paddock gates.';
    } else if (l.cycle === 'NIGHT' && Date.now() >= (brain._skipSleepUntil || 0)) {
        cmd = '!farmerSleep';
        thought = 'Nighttime detected, returning to personal home bed to sleep.';
    } else if ((l.surplus_items ?? 0) >= 48 && Date.now() >= (brain._skipChestUntil || 0)) {
        cmd = '!storeFarmSurplus';
        thought = `Surplus items (${l.surplus_items}) ready, depositing into personal house chest.`;
    } else if (Object.keys(brain.state.property.home_chests_map || {}).length === 0 && Date.now() >= (brain._skipHomeScanUntil || 0)) {
        cmd = '!scanHomeChests';
        thought = 'Inspecting all chests in my house to catalog tools, seeds, and food reserves.';
    } else if (!brain.state.property.world_atlas && Date.now() >= (brain._skipTourUntil || 0)) {
        cmd = '!scanFullProperty';
        thought = 'Touring the entire property once to map chests, composters, crops, animal pens, and side trees.';
    } else if ((l.dropped_items ?? 0) >= 4 && Date.now() >= (brain._skipDropSweepUntil || 0)) {
        cmd = '!patrolFarm';
        brain._skipDropSweepUntil = Date.now() + 15000;
        thought = `ClearLag magnet: rescuing ${l.dropped_items} dropped items on ground cleanly.`;
    } else if (((l.seed_reserve ?? 0) < 8 && (l.empty_farmland ?? 0) > 0 || (l.food_reserve ?? 0) < 4) && Date.now() >= (brain._skipRestockUntil || 0) && Object.keys(brain.state.property.chest_contents || {}).length > 0) {
        cmd = '!restockFromVault';
        thought = `Reserves low (Seeds=${l.seed_reserve}, Food=${l.food_reserve}), restocking cleanly from personal chest.`;
    } else if ((l.trampled_soil ?? 0) > 0 && Date.now() >= (brain._skipRepairUntil || 0)) {
        cmd = '!repairFarmSoil';
        thought = `Plot-First Repair: ${l.trampled_soil} trampled dirt spot(s) detected in farm plots, tilling & restoring before other work.`;
    } else if ((l.empty_farmland ?? 0) >= 4 && (l.seed_reserve ?? 0) > 0 && Date.now() >= (brain._skipReplantUntil || 0)) {
        cmd = '!replantFarm';
        params = { max_count: 16 };
        thought = `Eco-Brain: ${l.empty_farmland} empty farmland spots waiting, replanting seeds cleanly.`;
    } else if ((l.mature_ready ?? 0) > 0 && Date.now() >= (brain._skipHarvestUntil || 0)) {
        cmd = '!harvestMatureCrops';
        params = { max_count: 20 };
        thought = `Eco-Brain Turbo: ${l.mature_ready} mature crops ready, harvesting cluster of 20 and instant-replanting.`;
    } else if ((l.empty_farmland ?? 0) > 0 && (l.seed_reserve ?? 0) > 0 && Date.now() >= (brain._skipReplantUntil || 0)) {
        cmd = '!replantFarm';
        params = { max_count: 16 };
        thought = `Eco-Brain: ${l.empty_farmland} empty farmland spots found, replanting seeds.`;
    } else if (Date.now() >= (brain._skipRepairUntil || 0)) {
        cmd = '!repairFarmSoil';
        thought = 'Checking farm plots for trampled dirt to till and restore.';
    } else if (Date.now() >= (brain._skipBoneMealUntil || 0) && ((l.inventory?.bone_meal ?? 0) > 0 || (brain.state.property.chest_contents?.bone_meal ?? 0) > 0)) {
        cmd = '!useBoneMeal';
        thought = 'Sprinkling bone meal on immature crops to boost harvest speed.';
    } else if (Date.now() >= (brain._skipCompostUntil || 0) && ((l.inventory?.wheat_seeds ?? 0) > 96 || (l.inventory?.beetroot_seeds ?? 0) > 96)) {
        cmd = '!compostSeeds';
        thought = 'Converting excess seeds in composter into free bone_meal.';
    } else if (Date.now() >= (brain._skipBreedUntil || 0)) {
        cmd = '!tendAnimals';
        thought = 'Tending chickens, cows, sheep, and pigs inside property.';
    } else if ((brain.state.property.empty_tree_spots?.length ?? 0) > 0 && Object.keys(l.inventory || {}).some((k) => k.endsWith('_sapling'))) {
        cmd = '!harvestTrees';
        thought = 'Holding sapling for previously chopped orchard spot; replanting tree cleanly.';
    } else if (Date.now() >= (brain._skipTreeUntil || 0)) {
        cmd = '!harvestTrees';
        thought = 'Checking planted tree zone for mature trees to harvest and replant saplings.';
    } else if (Date.now() >= (brain._skipHomeScanUntil || 0)) {
        cmd = '!scanHomeChests';
        thought = 'Updating inventory catalog across all house chests.';
    } else if ((l.food_reserve ?? 0) < 4 && ((l.inventory?.wheat ?? 0) >= 3 || (l.inventory?.potato ?? 0) >= 2 || (l.inventory?.beef ?? 0) >= 2 || (l.inventory?.porkchop ?? 0) >= 2 || (l.inventory?.mutton ?? 0) >= 2 || (l.inventory?.chicken ?? 0) >= 2 || (l.inventory?.cod ?? 0) >= 2 || (l.inventory?.salmon ?? 0) >= 2)) {
        cmd = '!farmerCraftFood';
        thought = 'Low on edible food reserve, baking/cooking food in smoker or furnace.';
    } else if (Date.now() >= (brain._skipSupplyUntil || 0)) {
        cmd = '!restockSupplies';
        thought = 'Checking tool durability & torch reserves proactively before anything breaks.';
    } else if (Date.now() >= (brain._skipHydrateUntil || 0)) {
        cmd = '!hydrateFarm';
        thought = 'Verifying irrigation water holes across farm plots.';
    } else if (Date.now() >= (brain._skipTradeUntil || 0) && (l.surplus_items ?? 0) >= 16) {
        cmd = '!tradeVillagers';
        thought = 'Checking nearby farmer villagers inside property for best-rate emerald trades.';
    } else if (Date.now() >= (brain._skipConsolidateUntil || 0) && (l.storage_pct ?? 0) >= 60 && Object.keys(brain.state.property.home_chests_map || {}).length >= 2) {
        cmd = '!consolidateChests';
        thought = 'Consolidating split partial stacks across home chests to free storage slots.';
    } else if (Date.now() >= (brain._skipLightUntil || 0)) {
        cmd = '!lightPatrol';
        thought = 'Scanning compound pathways for dark spots needing safety torches.';
    } else if (Date.now() >= (brain._skipGearUntil || 0)) {
        cmd = '!equipGear';
        thought = 'Checking home chests for armor pieces and shield protection.';
    } else if (Date.now() >= (brain._skipFishUntil || 0) && ((l.inventory?.fishing_rod ?? 0) > 0 || (brain.state.property.chest_contents?.fishing_rod ?? 0) > 0)) {
        cmd = '!autoFish';
        thought = 'Farm idle — casting fishing rod cleanly at property pond.';
    } else {
        cmd = '!patrolFarm';
        thought = 'Crops still growing, patrolling farm sectors smoothly.';
    }

    brain.recordThought(thought, cmd);
    const built = buildCommand(cmd, params);
    const result = await executeCommand(agent, built);
    brain.recordCommandResult(cmd, result ?? 'done');
    return true;
}
