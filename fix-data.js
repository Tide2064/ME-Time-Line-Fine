/**
 * 数据修复脚本 - 将timeline.json中的base64图片转换为文件路径
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const IMAGES_DIR = path.join(__dirname, 'images');
const DATA_FILE = path.join(DATA_DIR, 'timeline.json');

/**
 * 保存Base64图片到文件
 * @param {string} base64Data Base64编码的图片数据
 * @param {string} filename 文件名
 * @returns {string|null} 保存后的相对路径
 */
function saveImage(base64Data, filename) {
    try {
        // 移除Base64前缀
        const base64Image = base64Data.replace(/^data:image\/\w+;base64,/, '');
        const buffer = Buffer.from(base64Image, 'base64');

        const filePath = path.join(IMAGES_DIR, filename);
        fs.writeFileSync(filePath, buffer);

        return `images/${filename}`;
    } catch (e) {
        console.error('保存图片失败:', e);
        return null;
    }
}

/**
 * 读取数据文件
 * @returns {Array} 记录数组
 */
function readData() {
    try {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        return JSON.parse(data);
    } catch (e) {
        console.error('读取数据失败:', e);
        return [];
    }
}

/**
 * 保存数据到文件
 * @param {Array} records 记录数组
 */
function saveData(records) {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(records, null, 2), 'utf8');
        return true;
    } catch (e) {
        console.error('保存数据失败:', e);
        return false;
    }
}

/**
 * 修复数据 - 将所有base64图片转换为文件路径
 */
function fixData() {
    console.log('开始修复数据...');

    // 确保目录存在
    if (!fs.existsSync(IMAGES_DIR)) {
        fs.mkdirSync(IMAGES_DIR, { recursive: true });
    }

    const records = readData();
    let fixedCount = 0;

    records.forEach((record, recordIndex) => {
        let hasChanges = false;

        // 处理多张图片
        if (record.images && Array.isArray(record.images) && record.images.length > 0) {
            const newImages = [];
            record.images.forEach((imgData, imgIndex) => {
                if (imgData && typeof imgData === 'string' && imgData.startsWith('data:image')) {
                    try {
                        const match = imgData.match(/data:image\/(\w+);base64/);
                        const ext = match ? match[1] : 'png';
                        const filename = `img_${record.id}_${imgIndex}.${ext}`;
                        const imagePath = saveImage(imgData, filename);
                        if (imagePath) {
                            newImages.push(imagePath);
                            console.log(`  修复记录 ${record.id} 的图片 ${imgIndex + 1}: ${imagePath}`);
                            hasChanges = true;
                        }
                    } catch (e) {
                        console.error(`  处理图片失败 (记录 ${record.id}, 图片 ${imgIndex}):`, e);
                    }
                } else if (imgData && typeof imgData === 'string' && imgData.startsWith('images/')) {
                    // 已经是路径格式，保留
                    newImages.push(imgData);
                }
            });
            record.images = newImages;
        }

        // 处理单张图片
        if (record.image && typeof record.image === 'string' && record.image.startsWith('data:image')) {
            try {
                const match = record.image.match(/data:image\/(\w+);base64/);
                const ext = match ? match[1] : 'png';
                const filename = `img_${record.id}.${ext}`;
                const imagePath = saveImage(record.image, filename);
                if (imagePath) {
                    record.image = imagePath;
                    console.log(`  修复记录 ${record.id} 的单张图片: ${imagePath}`);
                    hasChanges = true;
                }
            } catch (e) {
                console.error(`  处理单张图片失败 (记录 ${record.id}):`, e);
            }
        }

        if (hasChanges) {
            fixedCount++;
        }
    });

    // 保存修复后的数据
    if (saveData(records)) {
        console.log(`\n修复完成！共修复 ${fixedCount} 条记录`);
    } else {
        console.error('\n保存修复后的数据失败');
    }
}

// 执行修复
fixData();
