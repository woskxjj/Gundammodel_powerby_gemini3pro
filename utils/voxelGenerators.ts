
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import { VoxelData } from '../types';
import { COLORS, CONFIG } from './voxelConstants';

// Helper to prevent overlapping voxels
function setBlock(map: Map<string, VoxelData>, x: number, y: number, z: number, color: number) {
    const rx = Math.round(x);
    const ry = Math.round(y);
    const rz = Math.round(z);
    const key = `${rx},${ry},${rz}`;
    map.set(key, { x: rx, y: ry, z: rz, color });
}

// Set symmetric blocks across X axis
function setSym(map: Map<string, VoxelData>, x: number, y: number, z: number, color: number) {
    setBlock(map, x, y, z, color);
    if (Math.abs(x) > 0.1) setBlock(map, -x, y, z, color);
}

function generateSphere(map: Map<string, VoxelData>, cx: number, cy: number, cz: number, r: number, col: number, sy = 1) {
    const r2 = r * r;
    const xMin = Math.floor(cx - r);
    const xMax = Math.ceil(cx + r);
    const yMin = Math.floor(cy - r * sy);
    const yMax = Math.ceil(cy + r * sy);
    const zMin = Math.floor(cz - r);
    const zMax = Math.ceil(cz + r);

    for (let x = xMin; x <= xMax; x++) {
        for (let y = yMin; y <= yMax; y++) {
            for (let z = zMin; z <= zMax; z++) {
                const dx = x - cx;
                const dy = (y - cy) / sy;
                const dz = z - cz;
                if (dx * dx + dy * dy + dz * dz <= r2) {
                    setBlock(map, x, y, z, col);
                }
            }
        }
    }
}

// Fill a rectangular cuboid with symmetry option
function fillBox(map: Map<string, VoxelData>, x1: number, y1: number, z1: number, w: number, h: number, d: number, color: number, symmetric = false) {
    for (let x = x1; x < x1 + w; x++) {
        for (let y = y1; y < y1 + h; y++) {
            for (let z = z1; z < z1 + d; z++) {
                if (symmetric) setSym(map, x, y, z, color);
                else setBlock(map, x, y, z, color);
            }
        }
    }
}

// Fill a tapered shape (trapezoid prism)
function fillTaperedBox(map: Map<string, VoxelData>, x1: number, y1: number, z1: number, w: number, h: number, d: number, taperX: number, taperZ: number, color: number, symmetric = false) {
    for (let y = 0; y < h; y++) {
        const progress = y / h;
        const cx = w - (progress * taperX * 2);
        const cz = d - (progress * taperZ * 2);
        const ox = x1 + progress * taperX;
        const oz = z1 + progress * taperZ;
        
        for (let x = ox; x < ox + cx; x++) {
            for (let z = oz; z < oz + cz; z++) {
                if (symmetric) setSym(map, x, y1 + y, z, color);
                else setBlock(map, x, y1 + y, z, color);
            }
        }
    }
}

export const Generators = {
    Eagle: (): VoxelData[] => {
        const map = new Map<string, VoxelData>();
        // Branch
        for (let x = -8; x < 8; x++) {
            const y = Math.sin(x * 0.2) * 1.5;
            const z = Math.cos(x * 0.1) * 1.5;
            generateSphere(map, x, y, z, 1.8, COLORS.WOOD);
            if (Math.random() > 0.7) generateSphere(map, x, y + 2, z + (Math.random() - 0.5) * 3, 1.5, COLORS.GREEN);
        }
        // Body
        const EX = 0, EY = 2, EZ = 2;
        generateSphere(map, EX, EY + 6, EZ, 4.5, COLORS.DARK, 1.4);
        // Chest
        for (let x = EX - 2; x <= EX + 2; x++) for (let y = EY + 4; y <= EY + 9; y++) setBlock(map, x, y, EZ + 3, COLORS.LIGHT);
        // Wings (Rough approximation)
        for (let x of [-4, -3, 3, 4]) for (let y = EY + 4; y <= EY + 10; y++) for (let z = EZ - 2; z <= EZ + 3; z++) setBlock(map, x, y, z, COLORS.DARK);
        // Tail
        for (let x = EX - 2; x <= EX + 2; x++) for (let y = EY; y <= EY + 4; y++) for (let z = EZ - 5; z <= EZ - 3; z++) setBlock(map, x, y, z, COLORS.WHITE);
        // Head
        const HY = EY + 12, HZ = EZ + 1;
        generateSphere(map, EX, HY, HZ, 2.8, COLORS.WHITE);
        generateSphere(map, EX, HY - 2, HZ, 2.5, COLORS.WHITE);
        // Talons
        [[-2, 0], [-2, 1], [2, 0], [2, 1]].forEach(o => setBlock(map, EX + o[0], EY + o[1], EZ, COLORS.TALON));
        // Beak
        [[0, 1], [0, 2], [1, 1], [-1, 1]].forEach(o => setBlock(map, EX + o[0], HY, HZ + 2 + o[1], COLORS.GOLD));
        setBlock(map, EX, HY - 1, HZ + 3, COLORS.GOLD);
        // Eyes
        [[-1.5, COLORS.BLACK], [1.5, COLORS.BLACK]].forEach(o => setBlock(map, EX + o[0], HY + 0.5, HZ + 1.5, o[1]));
        [[-1.5, COLORS.WHITE], [1.5, COLORS.WHITE]].forEach(o => setBlock(map, EX + o[0], HY + 1.5, HZ + 1.5, o[1]));

        return Array.from(map.values());
    },

    Cat: (): VoxelData[] => {
        const map = new Map<string, VoxelData>();
        const CY = CONFIG.FLOOR_Y + 1; const CX = 0, CZ = 0;
        // Paws
        generateSphere(map, CX - 3, CY + 2, CZ, 2.2, COLORS.DARK, 1.2);
        generateSphere(map, CX + 3, CY + 2, CZ, 2.2, COLORS.DARK, 1.2);
        // Body
        for (let y = 0; y < 7; y++) {
            const r = 3.5 - (y * 0.2);
            generateSphere(map, CX, CY + 2 + y, CZ, r, COLORS.DARK);
            generateSphere(map, CX, CY + 2 + y, CZ + 2, r * 0.6, COLORS.WHITE);
        }
        // Legs
        for (let y = 0; y < 5; y++) {
            setBlock(map, CX - 1.5, CY + y, CZ + 3, COLORS.WHITE); setBlock(map, CX + 1.5, CY + y, CZ + 3, COLORS.WHITE);
            setBlock(map, CX - 1.5, CY + y, CZ + 2, COLORS.WHITE); setBlock(map, CX + 1.5, CY + y, CZ + 2, COLORS.WHITE);
        }
        // Head
        const CHY = CY + 9;
        generateSphere(map, CX, CHY, CZ, 3.2, COLORS.LIGHT, 0.8);
        // Ears
        [[-2, 1], [2, 1]].forEach(side => {
            setBlock(map, CX + side[0], CHY + 3, CZ, COLORS.DARK); setBlock(map, CX + side[0] * 0.8, CHY + 3, CZ + 1, COLORS.WHITE);
            setBlock(map, CX + side[0], CHY + 4, CZ, COLORS.DARK);
        });
        // Tail
        for (let i = 0; i < 12; i++) {
            const a = i * 0.3, tx = Math.cos(a) * 4.5, tz = Math.sin(a) * 4.5;
            if (tz > -2) { setBlock(map, CX + tx, CY, CZ + tz, COLORS.DARK); setBlock(map, CX + tx, CY + 1, CZ + tz, COLORS.DARK); }
        }
        // Face
        setBlock(map, CX - 1, CHY + 0.5, CZ + 2.5, COLORS.GOLD); setBlock(map, CX + 1, CHY + 0.5, CZ + 2.5, COLORS.GOLD);
        setBlock(map, CX - 1, CHY + 0.5, CZ + 3, COLORS.BLACK); setBlock(map, CX + 1, CHY + 0.5, CZ + 3, COLORS.BLACK);
        setBlock(map, CX, CHY, CZ + 3, COLORS.TALON);
        return Array.from(map.values());
    },

    Rabbit: (): VoxelData[] => {
        const map = new Map<string, VoxelData>();
        const LOG_Y = CONFIG.FLOOR_Y + 2.5;
        const RX = 0, RZ = 0;
        // Log
        for (let x = -6; x <= 6; x++) {
            const radius = 2.8 + Math.sin(x * 0.5) * 0.2;
            generateSphere(map, x, LOG_Y, 0, radius, COLORS.DARK);
            if (x === -6 || x === 6) generateSphere(map, x, LOG_Y, 0, radius - 0.5, COLORS.WOOD);
            if (Math.random() > 0.8) setBlock(map, x, LOG_Y + radius, (Math.random() - 0.5) * 2, COLORS.GREEN);
        }
        // Body
        const BY = LOG_Y + 2.5;
        generateSphere(map, RX - 1.5, BY + 1.5, RZ - 1.5, 1.8, COLORS.WHITE);
        generateSphere(map, RX + 1.5, BY + 1.5, RZ - 1.5, 1.8, COLORS.WHITE);
        generateSphere(map, RX, BY + 2, RZ, 2.2, COLORS.WHITE, 0.8);
        generateSphere(map, RX, BY + 2.5, RZ + 1.5, 1.5, COLORS.WHITE);
        setBlock(map, RX - 1.2, BY, RZ + 2.2, COLORS.LIGHT); setBlock(map, RX + 1.2, BY, RZ + 2.2, COLORS.LIGHT);
        setBlock(map, RX - 2.2, BY, RZ - 0.5, COLORS.WHITE); setBlock(map, RX + 2.2, BY, RZ - 0.5, COLORS.WHITE);
        generateSphere(map, RX, BY + 1.5, RZ - 2.5, 1.0, COLORS.WHITE);
        // Head
        const HY = BY + 4.5; const HZ = RZ + 1;
        generateSphere(map, RX, HY, HZ, 1.7, COLORS.WHITE);
        generateSphere(map, RX - 1.1, HY - 0.5, HZ + 0.5, 1.0, COLORS.WHITE);
        generateSphere(map, RX + 1.1, HY - 0.5, HZ + 0.5, 1.0, COLORS.WHITE);
        // Ears
        for (let y = 0; y < 5; y++) {
            const curve = y * 0.2;
            setBlock(map, RX - 0.8, HY + 1.5 + y, HZ - curve, COLORS.WHITE); setBlock(map, RX - 1.2, HY + 1.5 + y, HZ - curve, COLORS.WHITE);
            setBlock(map, RX - 1.0, HY + 1.5 + y, HZ - curve + 0.5, COLORS.LIGHT);
            setBlock(map, RX + 0.8, HY + 1.5 + y, HZ - curve, COLORS.WHITE); setBlock(map, RX + 1.2, HY + 1.5 + y, HZ - curve, COLORS.WHITE);
            setBlock(map, RX + 1.0, HY + 1.5 + y, HZ - curve + 0.5, COLORS.LIGHT);
        }
        setBlock(map, RX - 0.8, HY + 0.2, HZ + 1.5, COLORS.BLACK); setBlock(map, RX + 0.8, HY + 0.2, HZ + 1.5, COLORS.BLACK);
        setBlock(map, RX, HY - 0.5, HZ + 1.8, COLORS.TALON);
        return Array.from(map.values());
    },

    Twins: (): VoxelData[] => {
        const map = new Map<string, VoxelData>();
        function buildMiniEagle(offsetX: number, offsetZ: number, mirror: boolean) {
            // Branch
            for (let x = -5; x < 5; x++) {
                const y = Math.sin(x * 0.4) * 0.5;
                generateSphere(map, offsetX + x, y, offsetZ, 1.2, COLORS.WOOD);
                if (Math.random() > 0.8) generateSphere(map, offsetX + x, y + 1, offsetZ, 1, COLORS.GREEN);
            }
            const EX = offsetX, EY = 1.5, EZ = offsetZ;
            generateSphere(map, EX, EY + 4, EZ, 3.0, COLORS.DARK, 1.4);
            for (let x = EX - 1; x <= EX + 1; x++) for (let y = EY + 2; y <= EY + 6; y++) setBlock(map, x, y, EZ + 2, COLORS.LIGHT);
            for (let x = EX - 1; x <= EX + 1; x++) for (let y = EY + 2; y <= EY + 3; y++) setBlock(map, x, y, EZ - 3, COLORS.WHITE);
            for (let y = EY + 2; y <= EY + 6; y++) for (let z = EZ - 1; z <= EZ + 2; z++) { setBlock(map, EX - 3, y, z, COLORS.DARK); setBlock(map, EX + 3, y, z, COLORS.DARK); }
            const HY = EY + 8, HZ = EZ + 1;
            generateSphere(map, EX, HY, HZ, 2.0, COLORS.WHITE);
            setBlock(map, EX, HY, HZ + 2, COLORS.GOLD); setBlock(map, EX, HY - 0.5, HZ + 2, COLORS.GOLD);
            setBlock(map, EX - 1, HY + 0.5, HZ + 1, COLORS.BLACK); setBlock(map, EX + 1, HY + 0.5, HZ + 1, COLORS.BLACK);
            setBlock(map, EX - 1, EY, EZ, COLORS.TALON); setBlock(map, EX + 1, EY, EZ, COLORS.TALON);
        }
        buildMiniEagle(-10, 2, false);
        buildMiniEagle(10, -2, true);
        return Array.from(map.values());
    },

    Robot: (): VoxelData[] => {
        const map = new Map<string, VoxelData>();
        const { MECHA_WHITE, MECHA_BLUE, MECHA_RED, MECHA_GOLD, MECHA_GREY, MECHA_DARK, MECHA_CYAN } = COLORS;

        const FLOOR = CONFIG.FLOOR_Y; // -12
        
        // --- HIGH RESOLUTION SCALE (Double previous) ---
        // Previous Head Y was ~60 above floor. Target Head Y ~100 above floor.
        
        // --- FEET ---
        // Width 12, Depth 22, Height 10
        // Sole
        fillBox(map, 4, FLOOR, -8, 10, 3, 16, MECHA_RED, true);
        fillBox(map, 4, FLOOR, 8, 10, 3, 4, MECHA_RED, true); // Heel
        fillBox(map, 6, FLOOR, 4, 6, 2, 4, MECHA_GREY, true); // Arch

        // Foot Upper
        fillTaperedBox(map, 4, FLOOR + 3, -6, 10, 6, 14, 1.5, 2, MECHA_WHITE, true);
        // Ankle Guard
        fillBox(map, 5, FLOOR + 9, -2, 8, 4, 6, MECHA_WHITE, true);
        setSym(map, 5, FLOOR + 10, 0, MECHA_GREY); // Joint

        // --- LEGS ---
        const LEG_X = 9;
        const SHIN_START = FLOOR + 12;
        const SHIN_H = 28;
        
        // Lower Leg (Shin)
        // Main bulk
        fillTaperedBox(map, LEG_X - 4, SHIN_START, -4, 8, SHIN_H, 10, 1, 1, MECHA_WHITE, true);
        // Knee Thrusters / Vents
        fillBox(map, LEG_X - 2, SHIN_START + 18, 6, 4, 6, 2, MECHA_WHITE, true);
        fillBox(map, LEG_X - 1, SHIN_START + 20, 7, 2, 2, 1, MECHA_GOLD, true);
        // Calf Thrusters (Back)
        fillBox(map, LEG_X - 3, SHIN_START + 10, -7, 6, 12, 3, MECHA_BLUE, true);
        fillBox(map, LEG_X - 2, SHIN_START + 8, -8, 4, 4, 1, MECHA_GREY, true); // Nozzle

        // Knee Joint (Gold Frame)
        fillBox(map, LEG_X - 3, SHIN_START + SHIN_H, -3, 6, 4, 6, MECHA_GOLD, true);

        // Upper Leg (Thigh)
        const THIGH_START = SHIN_START + SHIN_H + 4;
        const THIGH_H = 20;
        fillTaperedBox(map, LEG_X - 3.5, THIGH_START, -3.5, 7, THIGH_H, 7, -0.5, -0.5, MECHA_WHITE, true);
        // Thigh Front Armor sliding mechanism
        setSym(map, LEG_X, THIGH_START + 8, 4, MECHA_GREY);

        // --- HIPS / WAIST ---
        const WAIST_Y = THIGH_START + THIGH_H; // Approx Y = 64 (from floor -12 -> 52 absolute)
        
        // Pelvis Block
        fillBox(map, -5, WAIST_Y, -4, 10, 8, 8, MECHA_WHITE, false);
        fillBox(map, -2, WAIST_Y, 4.1, 4, 6, 2, MECHA_RED, false); // Crotch Red
        setBlock(map, 0, WAIST_Y + 4, 5, MECHA_GOLD); // V mark

        // Front Skirts
        fillBox(map, 1, WAIST_Y - 12, 5, 7, 14, 2, MECHA_WHITE, true);
        fillBox(map, 2, WAIST_Y - 11, 7, 5, 10, 1, MECHA_BLUE, true); // Detail
        
        // Rear Skirt
        fillBox(map, -6, WAIST_Y - 14, -6, 12, 14, 2, MECHA_WHITE, false);
        
        // Side Railguns / Beam Saber Storage
        // These are complex on SF.
        // Railgun mechanism folded on side
        fillBox(map, 13, WAIST_Y - 10, -2, 4, 16, 6, MECHA_GREY, true); 
        fillBox(map, 14, WAIST_Y - 12, -2, 2, 20, 2, MECHA_WHITE, true); // Barrel
        // Beam Saber Handle (Red) mounted on top of railgun
        fillBox(map, 14, WAIST_Y + 6, -1, 2, 8, 2, MECHA_RED, true);

        // --- TORSO ---
        const TORSO_Y = WAIST_Y + 8;
        // Abdomen (Red Section)
        fillTaperedBox(map, -4, TORSO_Y, -3, 8, 8, 6, -1, -1, MECHA_RED, false);
        fillBox(map, -2, TORSO_Y + 2, 3, 4, 4, 1, MECHA_WHITE, false); // Hatch

        // Chest (Dark Blue)
        const CHEST_Y = TORSO_Y + 8;
        fillTaperedBox(map, -7, CHEST_Y, -5, 14, 12, 12, 2, 1, MECHA_BLUE, false);
        
        // Chest Vents (Gold with outline)
        setSym(map, 4, CHEST_Y + 6, 6, MECHA_GOLD);
        setSym(map, 5, CHEST_Y + 6, 6, MECHA_GOLD);
        setSym(map, 4, CHEST_Y + 7, 6, MECHA_GOLD);
        
        // Collar / Neck Area
        fillBox(map, -5, CHEST_Y + 12, -3, 10, 3, 6, MECHA_WHITE, false);
        fillBox(map, -5, CHEST_Y + 13, 0, 10, 4, 1, MECHA_GOLD, false); // Collar detail

        // --- HEAD ---
        const HEAD_Y = CHEST_Y + 15;
        // Neck
        fillBox(map, -2, HEAD_Y - 2, -2, 4, 2, 4, MECHA_GREY, false);
        // Main Helmet
        fillBox(map, -3.5, HEAD_Y, -4, 7, 7, 8, MECHA_WHITE, false);
        // Face Mask
        fillBox(map, -2.5, HEAD_Y, 2, 5, 5, 3, MECHA_WHITE, false);
        fillBox(map, -0.5, HEAD_Y + 4, 4.5, 1, 1, 1, MECHA_CYAN, false); // Camera
        // Chin
        fillBox(map, -1, HEAD_Y, 4.5, 2, 2, 1, MECHA_RED, false);
        // Eyes
        setSym(map, 1.5, HEAD_Y + 3, 4, MECHA_CYAN);
        // V-Fin (Complex Gold)
        setBlock(map, 0, HEAD_Y + 5, 4.5, MECHA_RED); // Center Jewel
        for (let i = 1; i < 8; i++) {
            setSym(map, i, HEAD_Y + 5 + (i * 0.4), 4, MECHA_GOLD);
            setSym(map, i * 0.6, HEAD_Y + 5 + (i * 0.7), 4, MECHA_GOLD);
        }

        // --- ARMS ---
        const SH_Y = CHEST_Y + 10;
        const ARM_X = 11;
        
        // Shoulder Armor
        fillBox(map, ARM_X, SH_Y - 2, -4, 8, 8, 8, MECHA_WHITE, true);
        fillBox(map, ARM_X + 8, SH_Y, -2, 2, 4, 4, MECHA_RED, true); // Thruster tip
        fillBox(map, ARM_X + 2, SH_Y + 6, -1, 4, 2, 2, MECHA_GOLD, true); // Inner frame hint
        
        // Upper Arm
        fillBox(map, ARM_X + 2, SH_Y - 8, -2, 4, 6, 4, MECHA_GREY, true);
        // Elbow
        fillBox(map, ARM_X + 1, SH_Y - 12, -2.5, 6, 4, 5, MECHA_GOLD, true);
        // Forearm
        fillTaperedBox(map, ARM_X + 0.5, SH_Y - 22, -3, 7, 10, 6, 1, 1, MECHA_WHITE, true);
        // Wrist
        fillBox(map, ARM_X + 1.5, SH_Y - 24, -1.5, 4, 2, 3, MECHA_GREY, true);
        // Hand (Fist)
        fillBox(map, ARM_X + 1, SH_Y - 28, -2, 5, 4, 4, MECHA_DARK, true);

        // --- BACKPACK (DRAGOON SYSTEM) ---
        const PACK_Y = CHEST_Y + 5;
        const PACK_Z = -8;
        
        // Main Thruster Unit
        fillBox(map, -6, PACK_Y - 8, PACK_Z - 6, 12, 16, 8, MECHA_DARK, false);
        fillBox(map, -2, PACK_Y - 12, PACK_Z - 8, 4, 12, 2, MECHA_RED, false); // Center stabilizer
        
        // Wing Roots
        const WING_PIVOT_X = 10;
        const WING_PIVOT_Y = PACK_Y + 2;
        
        // Generate 8 Wings (4 per side)
        // They should be spread out like a fan
        
        for (const side of [-1, 1]) {
            // Connector Arm
            fillBox(map, side === 1 ? 6 : -10, PACK_Y, PACK_Z - 2, 4, 4, 4, MECHA_GREY, false);
            
            // 4 Wings
            for (let w = 0; w < 4; w++) {
                // Fan angles
                // w=0 is highest, w=3 is lowest
                const angleRad = 0.3 + (w * 0.25); 
                const wingLength = 60 + (w * 5); // Upper wings longer
                
                // Offset Z slightly to stack them
                const zOffset = PACK_Z - 4 - (w * 2);
                
                for (let r = 0; r < wingLength; r++) {
                    const wx = (side * WING_PIVOT_X) + (side * r * Math.sin(angleRad));
                    const wy = WING_PIVOT_Y + (r * Math.cos(angleRad));
                    
                    // Wing Core (Blue)
                    setBlock(map, wx, wy, zOffset, MECHA_BLUE);
                    setBlock(map, wx + (side * 1), wy, zOffset, MECHA_BLUE);
                    
                    // Inner Frame (Gold) exposed
                    if (r > 10 && r < wingLength - 10) {
                        setBlock(map, wx, wy, zOffset + 1, MECHA_GOLD); 
                    } else {
                        setBlock(map, wx, wy, zOffset + 1, MECHA_DARK);
                    }
                    
                    // Outer Armor (White edges)
                    setBlock(map, wx - (side * 1), wy, zOffset, MECHA_WHITE);
                    setBlock(map, wx + (side * 2), wy, zOffset, MECHA_WHITE);
                    
                    // Dragoon Detachable Tip
                    if (r > wingLength - 8) {
                        fillBox(map, wx - 1, wy, zOffset - 1, 3, 1, 3, MECHA_BLUE, false);
                    }
                }
            }
        }

        return Array.from(map.values());
    }
};
