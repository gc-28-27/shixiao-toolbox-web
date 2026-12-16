/* ============================================================
   二维码编码器 - 从小程序 utils/qrcode.js 原样移植
   纯 JS / byte 模式 UTF-8 / Reed-Solomon / 8 掩码选优，挂到 window.QrCode
   ============================================================ */
(function (global) {
'use strict';

// 纯 JS 二维码编码器（byte 模式 / UTF-8），完全本地，不依赖网络或第三方库。
// 实现遵循 ISO/IEC 18004：数据编码 → Reed-Solomon 纠错 → 矩阵构造 → 8 种掩码评分选优。
// 输出 modules[y][x] 布尔矩阵，true 表示黑块。

// 纠错等级：formatBits 用于格式信息，perBlock/blocks 按版本 1~40 索引。
var ECC = {
    L: { formatBits: 1, perBlock: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30], blocks: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25] },
    M: { formatBits: 0, perBlock: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28], blocks: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49] },
    Q: { formatBits: 3, perBlock: [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30], blocks: [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68] },
    H: { formatBits: 2, perBlock: [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30], blocks: [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81] },
};

function createQrCode(text, level) {
    if (typeof text !== 'string' || text.length === 0) {
        throw new Error('内容不能为空');
    }
    const ecl = ECC[level] || ECC.M;
    const bytes = utf8Encode(text);

    // 选择能容纳数据的最小版本
    let version = 0;
    for (let v = 1; v <= 40; v += 1) {
        const capacityBits = getNumDataCodewords(v, ecl) * 8;
        if (4 + byteCharCountBits(v) + bytes.length * 8 <= capacityBits) {
            version = v;
            break;
        }
    }
    if (version === 0) {
        throw new Error('内容太长，超出二维码容量');
    }

    const size = version * 4 + 17;
    const qr = makeMatrix(size);

    // 构造位流：模式(0100) + 字符数 + 数据
    const bits = [];
    appendBits(bits, 0b0100, 4);
    appendBits(bits, bytes.length, byteCharCountBits(version));
    for (let i = 0; i < bytes.length; i += 1) {
        appendBits(bits, bytes[i], 8);
    }

    // 终止符 + 补齐到字节 + 交替填充字节
    const capacityBits = getNumDataCodewords(version, ecl) * 8;
    appendBits(bits, 0, Math.min(4, capacityBits - bits.length));
    appendBits(bits, 0, (8 - bits.length % 8) % 8);
    let pad = 0xEC;
    while (bits.length < capacityBits) {
        appendBits(bits, pad, 8);
        pad ^= 0xFD;
    }

    // 位流转字节
    const dataBytes = [];
    for (let i = 0; i < bits.length; i += 8) {
        let value = 0;
        for (let j = 0; j < 8; j += 1) {
            value = (value << 1) | bits[i + j];
        }
        dataBytes.push(value);
    }

    // 分块 + 每块生成纠错码字
    const numBlocks = ecl.blocks[version];
    const blockEccLen = ecl.perBlock[version];
    const rawCodewords = Math.floor(getNumRawDataModules(version) / 8);
    const numShortBlocks = numBlocks - rawCodewords % numBlocks;
    const shortBlockLen = Math.floor(rawCodewords / numBlocks);
    const shortDataLen = shortBlockLen - blockEccLen;

    const rsDiv = rsDivisor(blockEccLen);
    const blocks = [];
    let offset = 0;
    for (let i = 0; i < numBlocks; i += 1) {
        const dataLen = shortDataLen + (i < numShortBlocks ? 0 : 1);
        const dat = dataBytes.slice(offset, offset + dataLen);
        offset += dataLen;
        blocks.push({ dat: dat, ecc: rsRemainder(dat, rsDiv) });
    }

    // 交织数据码字与纠错码字
    const codewords = [];
    for (let col = 0; col < shortDataLen + 1; col += 1) {
        for (let i = 0; i < numBlocks; i += 1) {
            if (col < blocks[i].dat.length) {
                codewords.push(blocks[i].dat[col]);
            }
        }
    }
    for (let col = 0; col < blockEccLen; col += 1) {
        for (let i = 0; i < numBlocks; i += 1) {
            codewords.push(blocks[i].ecc[col]);
        }
    }

    // 绘制功能图形，再放数据码字
    drawFunctionPatterns(qr, version, ecl, size);
    drawCodewords(qr, codewords, size);

    // 8 种掩码评分选最优
    let minPenalty = Infinity;
    let bestMask = 0;
    for (let i = 0; i < 8; i += 1) {
        applyMask(qr, i, size);
        drawFormatBits(qr, ecl, i, size);
        const penalty = getPenaltyScore(qr, size);
        if (penalty < minPenalty) {
            minPenalty = penalty;
            bestMask = i;
        }
        applyMask(qr, i, size);
    }
    applyMask(qr, bestMask, size);
    drawFormatBits(qr, ecl, bestMask, size);

    return {
        version: version,
        size: size,
        mask: bestMask,
        level: level,
        modules: qr.modules,
    };
}

function makeMatrix(size) {
    const modules = [];
    const isFunction = [];
    for (let i = 0; i < size; i += 1) {
        modules.push(new Array(size).fill(false));
        isFunction.push(new Array(size).fill(false));
    }
    return { size: size, modules: modules, isFunction: isFunction };
}

function setFunctionModule(qr, x, y, dark) {
    qr.modules[y][x] = !!dark;
    qr.isFunction[y][x] = true;
}

function appendBits(bits, value, len) {
    for (let i = len - 1; i >= 0; i -= 1) {
        bits.push((value >>> i) & 1);
    }
}

function getBit(value, i) {
    return ((value >>> i) & 1) !== 0;
}

function byteCharCountBits(ver) {
    return ver <= 9 ? 8 : 16;
}

function getNumRawDataModules(ver) {
    let result = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
        const numAlign = Math.floor(ver / 7) + 2;
        result -= (25 * numAlign - 10) * numAlign - 55;
        if (ver >= 7) {
            result -= 36;
        }
    }
    return result;
}

function getNumDataCodewords(ver, ecl) {
    return Math.floor(getNumRawDataModules(ver) / 8) - ecl.perBlock[ver] * ecl.blocks[ver];
}

// GF(256) 乘法，本原多项式 0x11D
function gfMultiply(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i -= 1) {
        z = (z << 1) ^ ((z >>> 7) * 0x11D);
        z ^= ((y >>> i) & 1) * x;
    }
    return z & 0xFF;
}

function rsDivisor(degree) {
    const result = new Array(degree - 1).fill(0);
    result.push(1);
    let root = 1;
    for (let i = 0; i < degree; i += 1) {
        for (let j = 0; j < result.length; j += 1) {
            result[j] = gfMultiply(result[j], root);
            if (j + 1 < result.length) {
                result[j] ^= result[j + 1];
            }
        }
        root = gfMultiply(root, 0x02);
    }
    return result;
}

function rsRemainder(data, divisor) {
    const result = new Array(divisor.length).fill(0);
    for (let i = 0; i < data.length; i += 1) {
        const factor = data[i] ^ result.shift();
        result.push(0);
        for (let j = 0; j < divisor.length; j += 1) {
            result[j] ^= gfMultiply(divisor[j], factor);
        }
    }
    return result;
}

function drawFunctionPatterns(qr, ver, ecl, size) {
    // 定时图案
    for (let i = 0; i < size; i += 1) {
        setFunctionModule(qr, 6, i, i % 2 === 0);
        setFunctionModule(qr, i, 6, i % 2 === 0);
    }
    // 定位图案 + 分隔符
    drawFinderPattern(qr, 3, 3, size);
    drawFinderPattern(qr, size - 4, 3, size);
    drawFinderPattern(qr, 3, size - 4, size);
    // 对齐图案
    const alignPos = getAlignmentPatternPositions(ver);
    for (let i = 0; i < alignPos.length; i += 1) {
        for (let j = 0; j < alignPos.length; j += 1) {
            if ((i === 0 && j === 0) || (i === 0 && j === alignPos.length - 1) || (i === alignPos.length - 1 && j === 0)) {
                continue;
            }
            drawAlignmentPattern(qr, alignPos[i], alignPos[j]);
        }
    }
    // 格式信息占位 + 版本信息
    drawFormatBits(qr, ecl, 0, size);
    if (ver >= 7) {
        drawVersion(qr, ver, size);
    }
}

function drawFinderPattern(qr, x, y, size) {
    for (let dy = -4; dy <= 4; dy += 1) {
        for (let dx = -4; dx <= 4; dx += 1) {
            const dist = Math.max(Math.abs(dx), Math.abs(dy));
            const xx = x + dx;
            const yy = y + dy;
            if (xx >= 0 && xx < size && yy >= 0 && yy < size) {
                setFunctionModule(qr, xx, yy, dist !== 2 && dist !== 4);
            }
        }
    }
}

function drawAlignmentPattern(qr, x, y) {
    for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
            setFunctionModule(qr, x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
    }
}

function getAlignmentPatternPositions(ver) {
    if (ver === 1) {
        return [];
    }
    const numAlign = Math.floor(ver / 7) + 2;
    // 注意：先做整数除法再乘 2（不是 ceil）。版本 7+ 有多个对齐中心时这一点至关重要。
    const step = ver === 32 ? 26 : Math.floor((ver * 4 + numAlign * 2 + 1) / (numAlign * 2 - 2)) * 2;
    const result = [6];
    for (let pos = ver * 4 + 10; result.length < numAlign; pos -= step) {
        result.splice(1, 0, pos);
    }
    return result;
}

function drawFormatBits(qr, ecl, mask, size) {
    const data = ecl.formatBits << 3 | mask;
    let rem = data;
    for (let i = 0; i < 10; i += 1) {
        rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    }
    const bits = ((data << 10) | rem) ^ 0x5412;
    for (let i = 0; i <= 5; i += 1) setFunctionModule(qr, 8, i, getBit(bits, i));
    setFunctionModule(qr, 8, 7, getBit(bits, 6));
    setFunctionModule(qr, 8, 8, getBit(bits, 7));
    setFunctionModule(qr, 7, 8, getBit(bits, 8));
    for (let i = 9; i < 15; i += 1) setFunctionModule(qr, 14 - i, 8, getBit(bits, i));
    for (let i = 0; i < 8; i += 1) setFunctionModule(qr, size - 1 - i, 8, getBit(bits, i));
    for (let i = 8; i < 15; i += 1) setFunctionModule(qr, 8, size - 15 + i, getBit(bits, i));
    setFunctionModule(qr, 8, size - 8, true);
}

function drawVersion(qr, ver, size) {
    let rem = ver;
    for (let i = 0; i < 12; i += 1) {
        rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
    }
    const bits = (ver << 12) | rem;
    for (let i = 0; i < 18; i += 1) {
        const bit = getBit(bits, i);
        const a = size - 11 + i % 3;
        const b = Math.floor(i / 3);
        setFunctionModule(qr, a, b, bit);
        setFunctionModule(qr, b, a, bit);
    }
}

function drawCodewords(qr, data, size) {
    let i = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6) {
            right = 5;
        }
        for (let vert = 0; vert < size; vert += 1) {
            for (let j = 0; j < 2; j += 1) {
                const x = right - j;
                const upward = ((right + 1) & 2) === 0;
                const y = upward ? size - 1 - vert : vert;
                if (!qr.isFunction[y][x] && i < data.length * 8) {
                    qr.modules[y][x] = getBit(data[i >>> 3], 7 - (i & 7));
                    i += 1;
                }
            }
        }
    }
}

function maskBit(mask, x, y) {
    switch (mask) {
        case 0: return (x + y) % 2 === 0;
        case 1: return y % 2 === 0;
        case 2: return x % 3 === 0;
        case 3: return (x + y) % 3 === 0;
        case 4: return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
        case 5: return (x * y) % 2 + (x * y) % 3 === 0;
        case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0;
        case 7: return ((x + y) % 2 + (x * y) % 3) % 2 === 0;
        default: return false;
    }
}

function applyMask(qr, mask, size) {
    for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
            if (!qr.isFunction[y][x] && maskBit(mask, x, y)) {
                qr.modules[y][x] = !qr.modules[y][x];
            }
        }
    }
}

function getPenaltyScore(qr, size) {
    let result = 0;
    for (let i = 0; i < size; i += 1) {
        // 列
        let runColor = false;
        let runX = 0;
        let runHistory = new Array(7).fill(0);
        for (let j = 0; j < size; j += 1) {
            const color = qr.modules[j][i];
            if (color === runColor) {
                runX += 1;
                if (runX === 5) result += 3;
                else if (runX > 5) result += 1;
            } else {
                finderPenaltyAddHistory(runX, runHistory, size);
                if (!runColor) result += finderPenaltyCountPatterns(runHistory) * 40;
                runColor = color;
                runX = 1;
            }
        }
        result += finderPenaltyTerminateAndCount(runColor, runX, runHistory, size) * 40;
        // 行
        runColor = false;
        runX = 0;
        runHistory = new Array(7).fill(0);
        for (let j = 0; j < size; j += 1) {
            const color = qr.modules[i][j];
            if (color === runColor) {
                runX += 1;
                if (runX === 5) result += 3;
                else if (runX > 5) result += 1;
            } else {
                finderPenaltyAddHistory(runX, runHistory, size);
                if (!runColor) result += finderPenaltyCountPatterns(runHistory) * 40;
                runColor = color;
                runX = 1;
            }
        }
        result += finderPenaltyTerminateAndCount(runColor, runX, runHistory, size) * 40;
    }
    // 2x2 同色块
    for (let y = 0; y < size - 1; y += 1) {
        for (let x = 0; x < size - 1; x += 1) {
            const color = qr.modules[y][x];
            if (color === qr.modules[y][x + 1] && color === qr.modules[y + 1][x] && color === qr.modules[y + 1][x + 1]) {
                result += 3;
            }
        }
    }
    // 黑白平衡
    let dark = 0;
    for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
            if (qr.modules[y][x]) dark += 1;
        }
    }
    const total = size * size;
    result += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
    return result;
}

function finderPenaltyCountPatterns(runHistory) {
    const n = runHistory[1];
    const core = n > 0 && runHistory[2] === n && runHistory[3] === n * 3 && runHistory[4] === n && runHistory[5] === n;
    return (core && runHistory[0] >= n * 4 && runHistory[6] >= n ? 1 : 0)
        + (core && runHistory[6] >= n * 4 && runHistory[0] >= n ? 1 : 0);
}

function finderPenaltyTerminateAndCount(currentRunColor, currentRunLength, runHistory, size) {
    if (currentRunColor) {
        finderPenaltyAddHistory(currentRunLength, runHistory, size);
        currentRunLength = 0;
    }
    currentRunLength += size;
    finderPenaltyAddHistory(currentRunLength, runHistory, size);
    return finderPenaltyCountPatterns(runHistory);
}

function finderPenaltyAddHistory(currentRunLength, runHistory, size) {
    if (runHistory[0] === 0) {
        currentRunLength += size;
    }
    runHistory.pop();
    runHistory.unshift(currentRunLength);
}

function utf8Encode(str) {
    const out = [];
    for (let i = 0; i < str.length; i += 1) {
        let c = str.charCodeAt(i);
        if (c < 0x80) {
            out.push(c);
        } else if (c < 0x800) {
            out.push(0xC0 | (c >> 6), 0x80 | (c & 0x3F));
        } else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < str.length) {
            const c2 = str.charCodeAt(i + 1);
            if (c2 >= 0xDC00 && c2 <= 0xDFFF) {
                c = 0x10000 + ((c - 0xD800) << 10) + (c2 - 0xDC00);
                i += 1;
                out.push(0xF0 | (c >> 18), 0x80 | ((c >> 12) & 0x3F), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
            } else {
                out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
            }
        } else {
            out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
        }
    }
    return out;
}

global.QrCode = { createQrCode: createQrCode };

})(window);
