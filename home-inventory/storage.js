'use strict';
const categories = ['数码电子', '生活用品', '服饰配件', '厨房用品', '工具五金', '文件资料', '其他'];
const sampleData = [
  ['头戴式降噪耳机', 0, '书房', '书桌左侧抽屉', '耳麦 银色 蓝牙 音乐 无线', 0, true],
  ['复古微单相机', 0, '客厅', '电视柜第二层', '摄影 黑色 数码相机', 1],
  ['珐琅铸铁锅', 3, '厨房', '灶台下方橱柜', '绿色 炖锅 汤锅', 2],
  ['圆框眼镜', 2, '主卧', '床头柜上层', '棕色 近视眼镜 眼镜架', 3, true],
  ['家用电钻', 4, '阳台', '工具箱', '黄色 充电钻 螺丝刀', 5],
  ['无线蓝牙耳机', 0, '主卧', '梳妆台抽屉', '耳塞 白色 充电盒', 6],
  ['针织毛衣', 2, '次卧', '衣柜上层', '冬装 羊毛衫 米色', 4],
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
      const request = indexedDB.open('shiwuji-home-v1', 2);
      request.onupgradeneeded = event => {
        const items = event.oldVersion ? request.transaction.objectStore('records')
          : request.result.createObjectStore('records', {keyPath:'id'});
        request.result.createObjectStore('scenes', {keyPath:'id'});
        items.createIndex('sceneId','sceneId');
        if (event.oldVersion) return;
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
      const tx = db.transaction(['records','preferences','scenes'], mode);
      tx.onabort = () => reject(tx.error || Error('存储中断'));
      let result;
      tx.oncomplete = () => {
        if (mode === 'readwrite') channel?.postMessage('refresh');
        resolve(result?.());
      };
      try {
        result = run(tx.objectStore('records'),tx.objectStore('preferences'),tx.objectStore('scenes'));
      } catch (e) {
        tx.abort();
        reject(e);
      }
    });
  }
  function load() {
    return transaction('readonly', (items,prefs,scenes) => {
      const data = items.getAll(), hidden = prefs.get('hidden'), photos = scenes.getAll();
      return () => ({records:data.result, hidden:!!hidden.result, scenes:new Map(photos.result.map(s => [s.id,s]))});
    });
  }
  // Count references after all writes in the same transaction, including backup merges.
  function release(items,scenes,id) {
    if (!id) return;
    const count = items.index('sceneId').count(id);
    count.onsuccess = () => { if (!count.result) scenes.delete(id); };
  }
  function save(records, merge = false, photos = []) {
    return transaction('readwrite', (items,prefs,scenes) => {
      const check = new Set();
      for (const photo of photos) {
        const prior = scenes.getKey(photo.id);
        prior.onsuccess = () => { if (!prior.result) scenes.add(photo); };
        check.add(photo.id);
      }
      let remaining = records.length;
      for (const item of records) {
        const existing = items.get(item.id);
        existing.onsuccess = () => {
          const old = existing.result;
          if (!merge || !old || item.updated > old.updated) {
            if (old?.sceneId && old.sceneId !== item.sceneId) check.add(old.sceneId);
            if (item.sceneId) {
              const linked = scenes.getKey(item.sceneId);
              linked.onsuccess = () => { if (!linked.result) items.transaction.abort(); };
            }
            items.put(item);
          }
          if (!--remaining) for (const id of check) release(items,scenes,id);
        };
      }
      if (records.some(item => !item.sample)) prefs.put(true, 'hidden');
    });
  }
  function remove(id) {
    return transaction('readwrite', (items,_,scenes) => {
      const prior = items.get(id);
      prior.onsuccess = () => {
        items.delete(id);
        release(items,scenes,prior.result?.sceneId);
      };
    });
  }
  function move(ids,room,place) {
    return transaction('readwrite', items => {
      for (const id of ids) {
        const current = items.get(id);
        current.onsuccess = () => {
          if (!current.result || current.result.sample) return items.transaction.abort();
          items.put({...current.result,room,place,updated:Date.now()});
        };
      }
    });
  }
  function hide(hidden) {
    return transaction('readwrite', (_,prefs) => { prefs.put(hidden, 'hidden'); });
  }
  return {open,load,save,remove,move,hide,channel};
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
function validBox(box) {
  return Array.isArray(box) && box.length === 4 && box.every(v => Number.isFinite(v) && v >= 0 && v <= 1000)
    && box[2] > box[0] && box[3] > box[1];
}
async function backupBlob(records, scenes) {
  const data = [];
  const photos = [];
  for (const r of records) data.push({...r, photo:r.photo ? await toDataURL(r.photo) : null});
  for (const s of scenes.values()) photos.push({...s,photo:await toDataURL(s.photo)});
  return new Blob([JSON.stringify({format:'shiwuji-v2',items:data,scenes:photos})], {type:'application/json'});
}
function decodeJPEG(url) {
  if (typeof url !== 'string' || !url.startsWith('data:image/jpeg;base64,') || url.length > 8000000) throw Error();
  const raw = atob(url.slice(23));
  if (!raw.startsWith('\xff\xd8\xff') || !raw.endsWith('\xff\xd9')) throw Error();
  return new Blob([Uint8Array.from(raw, c => c.charCodeAt(0))], {type:'image/jpeg'});
}
async function readBackup(file) {
  const data = JSON.parse(await file.text());
  const v2 = data?.format === 'shiwuji-v2';
  if ((!v2 && data?.format !== 'shiwuji-v1') || !Array.isArray(data.items) || !data.items.length) throw Error();
  if (v2 && !Array.isArray(data.scenes)) throw Error();
  const photos = new Map();
  for (const s of v2 ? data.scenes : []) {
    if (typeof s.id !== 'string' || !/^scene-[a-f0-9]{32}$/.test(s.id) || photos.has(s.id) ||
        typeof s.room !== 'string' || s.room.length > 30 || typeof s.place !== 'string' || s.place.length > 80) throw Error();
    photos.set(s.id,{id:s.id,photo:decodeJPEG(s.photo),room:s.room,place:s.place});
  }
  const ids = new Set();
  const fields = {title:60,room:30,place:80,tags:180,note:1000};
  const items = data.items.map(r => {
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
    item.quantity = v2 ? r.quantity ?? 1 : 1;
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 9999) throw Error();
    if (v2 && r.sceneId != null) {
      if (!photos.has(r.sceneId) || (r.box != null && !validBox(r.box))) throw Error();
      item.sceneId = r.sceneId;
      item.box = r.box ?? null;
    }
    if (r.photo !== null) item.photo = decodeJPEG(r.photo);
    return item;
  });
  return {items,scenes:[...photos.values()]};
}
