'use strict';
const categories = ['数码电子', '生活用品', '服饰配件', '厨房用品', '工具五金', '文件资料', '其他'];
const sampleData = [
  ['头戴式降噪耳机', 0, '书房', '书桌左侧抽屉', '耳麦 银色 蓝牙 音乐 无线', 0, true],
  ['复古微单相机', 0, '客厅', '电视柜第二层', '摄影 黑色 数码相机', 1],
  ['珐琅铸铁锅', 3, '厨房', '灶台下方橱柜', '绿色 炖锅 汤锅', 2],
  ['圆框眼镜', 2, '卧室', '床头柜上层', '棕色 近视眼镜 眼镜架', 3, true],
  ['家用电钻', 4, '阳台', '工具箱', '黄色 充电钻 螺丝刀', 5],
  ['无线蓝牙耳机', 0, '卧室', '梳妆台抽屉', '耳塞 白色 充电盒', 6],
  ['针织毛衣', 2, '卧室', '衣柜上层', '冬装 羊毛衫 米色', 4],
  ['家庭急救包', 1, '客厅', '储物柜第一层', '医药箱 药品 红色 药包', 7, true],
  ['保修单文件夹', 5, '书房', '书柜第三层', '发票 资料 售后', 8],
  ['手冲咖啡壶', 3, '厨房', '咖啡角', '咖啡器具 滤杯', 9],
  ['休闲运动鞋', 2, '玄关', '鞋柜第二层', '米白色 板鞋', 10],
  ['伸缩卷尺', 4, '阳台', '工具箱', '尺子 测量 黄色', 11]
];
const inventory = (() => {
  let db;
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('shiwujiv1') : null;
  function open() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('shiwuji-home-v1', 1);
      request.onupgradeneeded = () => {
        const items = request.result.createObjectStore('records', {keyPath:'id'});
        request.result.createObjectStore('preferences');
        sampleData.forEach(([title, category, room, place, tags, art, liked], i) => {
          const created = Date.now() - i * 86400000;
          items.put({id:'demo-' + art, title, category:categories[category], room, place, tags,
            art, liked:!!liked, sample:true, created, updated:created, note:''});
        });
      };
      request.onsuccess = () => {
        db = request.result;
        db.onversionchange = () => db.close();
        resolve();
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(Error('数据库暂不可用'));
    });
  }
  function transaction(mode, run) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['records','preferences'], mode);
      tx.onabort = () => reject(tx.error || Error('存储中断'));
      let result;
      tx.oncomplete = () => {
        if (mode === 'readwrite') channel?.postMessage('refresh');
        resolve(result?.());
      };
      try {
        result = run(tx.objectStore('records'),tx.objectStore('preferences'));
      } catch (e) {
        tx.abort();
        reject(e);
      }
    });
  }
  function load() {
    return transaction('readonly', (items,prefs) => {
      const data = items.getAll(), hidden = prefs.get('hidden');
      return () => ({records:data.result, hidden:!!hidden.result});
    });
  }
  function save(records, merge = false) {
    return transaction('readwrite', (items,prefs) => {
      for (const item of records) {
        if (merge) {
          const existing = items.get(item.id);
          existing.onsuccess = () => {
            if (!existing.result || item.updated > existing.result.updated) items.put(item);
          };
        } else items.put(item);
        if (!item.sample) prefs.put(true, 'hidden');
      }
    });
  }
  function remove(id) {
    return transaction('readwrite', items => { items.delete(id); });
  }
  function hide(hidden) {
    return transaction('readwrite', (_,prefs) => { prefs.put(hidden, 'hidden'); });
  }
  return {open,load,save,remove,hide,channel};
})();

function toDataURL(blob) {
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
function makeId() {
  return 'item-' + Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2,'0')).join('');
}
async function backupBlob(records) {
  const data = [];
  for (const r of records) data.push({...r, photo:r.photo ? await toDataURL(r.photo) : null});
  return new Blob([JSON.stringify({format:'shiwuji-v1',items:data})], {type:'application/json'});
}
async function readBackup(file) {
  const data = JSON.parse(await file.text());
  if (data?.format !== 'shiwuji-v1' || !Array.isArray(data.items) || !data.items.length) throw Error();
  const ids = new Set();
  const fields = {title:60,room:30,place:80,tags:180,note:1000};
  return data.items.map(r => {
    if (!r || typeof r.id !== 'string' || !/^item-[a-f0-9]{32}$/.test(r.id) || ids.has(r.id) ||
        !categories.includes(r.category) || typeof r.liked !== 'boolean' ||
        ![r.created,r.updated].every(n => Number.isSafeInteger(n) && n > 0 && n < 8640000000000000)) throw Error();
    ids.add(r.id);
    const item = {id:r.id,category:r.category,created:r.created,updated:r.updated,liked:r.liked,photo:null};
    for (const [k,limit] of Object.entries(fields)) {
      if (typeof r[k] !== 'string' || r[k].length > limit) throw Error();
      item[k] = r[k];
    }
    if (!item.title.trim() || !item.room.trim()) throw Error();
    if (r.photo !== null) {
      if (typeof r.photo !== 'string' || !r.photo.startsWith('data:image/jpeg;base64,') || r.photo.length > 8000000) throw Error();
      const raw = atob(r.photo.slice(23));
      if (!raw.startsWith('\xff\xd8\xff') || !raw.endsWith('\xff\xd9')) throw Error();
      item.photo = new Blob([Uint8Array.from(raw, c => c.charCodeAt(0))], {type:'image/jpeg'});
    }
    return item;
  });
}
