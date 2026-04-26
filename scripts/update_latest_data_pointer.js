#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const dataDir = path.join(rootDir, 'data');
const pointerPath = path.join(dataDir, 'latest.json');

function findLatestDataFile() {
    const entries = fs.readdirSync(dataDir, { withFileTypes: true });
    const datedFiles = entries
        .filter((entry) => entry.isFile() && /^data_(\d{8})\.json$/.test(entry.name))
        .map((entry) => entry.name)
        .sort();

    return datedFiles[datedFiles.length - 1] || '';
}

function main() {
    const latestFile = findLatestDataFile();
    if (!latestFile) {
        console.error('未找到 data_YYYYMMDD.json 文件，无法生成 latest.json');
        process.exit(1);
    }

    const payload = {
        file: latestFile,
        generated_at: new Date().toISOString(),
    };

    fs.writeFileSync(pointerPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    console.log(`latest.json 已更新为 ${latestFile}`);
}

main();
