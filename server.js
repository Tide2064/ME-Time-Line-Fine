/**
 * 时光手札 - 后端服务
 * 提供数据读写和图片保存功能
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = 8080;
const DATA_DIR = path.join(__dirname, 'data');
const IMAGES_DIR = path.join(__dirname, 'images');
const DATA_FILE = path.join(DATA_DIR, 'timeline.json');

// 确保目录存在
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(IMAGES_DIR)) {
    fs.mkdirSync(IMAGES_DIR, { recursive: true });
}

// 确保数据文件存在
if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, '[]', 'utf8');
}

// MIME类型映射
const mimeTypes = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
};

/**
 * 获取文件的MIME类型
 * @param {string} filePath 文件路径
 * @returns {string} MIME类型
 */
function getMimeType(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    return mimeTypes[ext] || 'application/octet-stream';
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

// 创建服务器
const server = http.createServer((req, res) => {
    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname;
    
    // 设置CORS头
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }
    
    // API路由
    if (pathname === '/api/data') {
        if (req.method === 'GET') {
            // 获取数据
            const data = readData();
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(data));
            return;
        }
    }
    
    if (pathname === '/api/save') {
        if (req.method === 'POST') {
            // 保存数据
            let body = '';
            req.on('data', chunk => {
                body += chunk.toString();
            });
            req.on('end', () => {
                try {
                    const record = JSON.parse(body);

                    // 处理多张图片 - 将base64转换为文件路径
                    if (record.images && Array.isArray(record.images) && record.images.length > 0) {
                        const savedImagePaths = [];
                        record.images.forEach((imgData, index) => {
                            // 只处理base64格式的图片数据
                            if (imgData && typeof imgData === 'string' && imgData.startsWith('data:image')) {
                                try {
                                    const match = imgData.match(/data:image\/(\w+);base64/);
                                    const ext = match ? match[1] : 'png';
                                    const filename = `img_${Date.now()}_${index}.${ext}`;
                                    const imagePath = saveImage(imgData, filename);
                                    if (imagePath) {
                                        savedImagePaths.push(imagePath);
                                    }
                                } catch (e) {
                                    console.error('处理图片失败:', e);
                                }
                            } else if (imgData && typeof imgData === 'string' && imgData.startsWith('images/')) {
                                // 如果已经是路径格式，直接保留
                                savedImagePaths.push(imgData);
                            }
                        });
                        record.images = savedImagePaths;
                    }

                    // 兼容旧数据：如果只有单张图片
                    if (record.image && typeof record.image === 'string' && record.image.startsWith('data:image')) {
                        try {
                            const match = record.image.match(/data:image\/(\w+);base64/);
                            const ext = match ? match[1] : 'png';
                            const filename = `img_${Date.now()}.${ext}`;
                            const imagePath = saveImage(record.image, filename);
                            if (imagePath) {
                                record.image = imagePath;
                            }
                        } catch (e) {
                            console.error('处理单张图片失败:', e);
                        }
                    }

                    // 读取现有数据
                    const records = readData();
                    records.unshift(record);

                    // 保存数据
                    if (saveData(records)) {
                        res.writeHead(200, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ success: true, message: '保存成功' }));
                    } else {
                        res.writeHead(500, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ success: false, message: '保存失败' }));
                    }
                } catch (e) {
                    console.error('处理保存请求失败:', e);
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ success: false, message: '请求数据格式错误' }));
                }
            });
            return;
        }
    }
    
    // 静态文件服务
    let filePath = pathname === '/' ? '/index.html' : pathname;
    filePath = path.join(__dirname, filePath);
    
    // 安全检查：确保文件在根目录下
    if (!filePath.startsWith(__dirname)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
    }
    
    fs.readFile(filePath, (err, content) => {
        if (err) {
            if (err.code === 'ENOENT') {
                res.writeHead(404);
                res.end('Not Found');
            } else {
                res.writeHead(500);
                res.end('Server Error');
            }
        } else {
            res.writeHead(200, { 'Content-Type': getMimeType(filePath) });
            res.end(content);
        }
    });
});

server.listen(PORT, () => {
    console.log(`时光手札服务器运行在 http://localhost:${PORT}`);
    console.log(`数据文件: ${DATA_FILE}`);
    console.log(`图片目录: ${IMAGES_DIR}`);
});
