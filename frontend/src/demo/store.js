// The tour never forwards requests to Django. Each tab owns a disposable catalogue.
const KEY = "roamwell.tour.v1";
export const lifetime = 30 * 60 * 1000;
export const money = value => "₹" + Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export function dateAt(offset = 0, from = new Date()) {
  const d = typeof from === "string" ? new Date(from + "T12:00:00") : new Date(from);
  d.setDate(d.getDate() + offset);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
}
export const nights = (a,b) => (Date.parse(b) - Date.parse(a)) / 86400000;
const image = (key, label) => ({ id: 1, image_url: "/stays/" + key + ".jpg", alt_text: label });
function initial() {
  const hotels = [
    {id:1, name:"Palm Bay Retreat", city:"Goa", address:"Palm Grove Lane, Candolim", price_min:4800, rating:4.6, images:[image("goa","Pool terrace")]},
    {id:2, name:"Aravalli Lake Haveli", city:"Udaipur", address:"Lake View Lane, Ambrai Ghat", price_min:5400, rating:4.8, images:[image("udaipur","Lakeside courtyard")]},
  ];
  const rooms = [
    [1,"Garden King","garden",4800], [1,"Ocean Sunset Suite","ocean",7800],
    [2,"Indigo Courtyard King","courtyard",5400], [2,"Pichola Lake Suite","lake",8900]
  ].map(([hotel,room_name,key,price_per_night],i) => ({
    id:i+1, hotel, room_name, price_per_night, total_rooms:5, max_adults:2,
    max_children:1, images:[image(key,room_name)]
  }));
  const packages = rooms.map(r => ({
    id:r.id, room:r.id, hotel:r.hotel, name:r.room_name+" with breakfast",
    price:r.price_per_night+650, discount_percentage:0, duration_nights:1,
    includes_meals:true, includes_activities:false, description:"Breakfast for two"
  }));
  const bookings = [rooms[2], rooms[1]].map((r,i) => ({
    id:101+i, room:r.id, room_name:r.room_name, hotel_name:hotels[r.hotel-1].name,
    user_name:"Aarav Shah", user_email:"guest@example.invalid", num_adults:2, num_children:0,
    check_in:dateAt(5+i), check_out:dateAt(6+i), total_price:r.price_per_night,
    status:i ? "cancelled" : "confirmed", created_at:new Date().toISOString()
  }));
  return {hotels, rooms, packages, bookings, inventory:[], next:200};
}

function fail(error) {
  const e = new Error(error);
  e.response = {data:{error}};
  throw e;
}
function save(db) {
  try {
    db.expires = Date.now()+lifetime;
    sessionStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    fail("Browser storage is full or disabled. Remove a demo photo or restart the tour.");
  }
}
export function clearTour() { sessionStorage.removeItem(KEY); }
export function readTour() {
  const db = JSON.parse(sessionStorage.getItem(KEY) || "null");
  if (db?.expires > Date.now()) return db;
  const fresh = initial();
  save(fresh);
  return fresh;
}
export function touchTour() {
  const db = JSON.parse(sessionStorage.getItem(KEY) || "null");
  if (db?.expires > Date.now()) save(db);
}
export function stock(db, room, date) {
  const override = db.inventory.find(x => x.room === room.id && x.date === date);
  const booked = db.bookings.filter(b => b.status === "confirmed" && b.room === room.id &&
    b.check_in <= date && b.check_out > date).length;
  const total = override?.total_rooms ?? room.total_rooms;
  return {id:override?.id, room:room.id, date, total_rooms:total,
    booked_rooms:booked, available_rooms:total-booked, room_name:room.room_name};
}
export function fits(db, room, start, end, adults) {
  const n = nights(start,end);
  return start >= dateAt() && n >= 1 && n <= 60 && adults <= room.max_adults &&
    Array.from({length:n}, (_,i) => dateAt(i,start)).every(d => stock(db,room,d).available_rooms > 0);
}
export const dealPrice = p => Number((p.price*(1-p.discount_percentage/100)).toFixed(2));
export function reserve(roomId, offerId, start, end, adults) {
  const db = readTour();
  const room = db.rooms.find(r => r.id === roomId);
  if (!room || !fits(db,room,start,end,adults)) fail("Check the dates, guest count and remaining rooms.");
  const deal = db.packages.find(p => p.id === offerId && p.room === roomId);
  if (offerId && (!deal || deal.duration_nights !== nights(start,end))) fail("Please select a valid offer.");
  if (db.bookings.length >= 50) fail("Restart the demo to make more reservations.");
  const booking = {id:db.next++, room:room.id, room_name:room.room_name,
    hotel_name:db.hotels.find(h => h.id === room.hotel).name, package_name:deal?.name,
    user_name:"Aarav Shah", user_email:"guest@example.invalid", num_adults:adults, num_children:0,
    check_in:start, check_out:end, total_price:deal ? dealPrice(deal) : room.price_per_night*nights(start,end),
    status:"confirmed", created_at:new Date().toISOString()};
  db.bookings.unshift(booking);
  save(db);
  return booking;
}

function setStock(db, body, bulk, id) {
  const existing = db.inventory.find(x => x.id === id);
  const room = db.rooms.find(r => r.id === Number(body.room || existing?.room));
  const start = body.start_date || body.date || existing?.date;
  const count = bulk ? nights(start,body.end_date)+1 : 1;
  const total = Number(body.total_rooms);
  if (!room || !start || !Number.isInteger(total) || total<0 || !Number.isInteger(count) || count<1 || count>60)
    fail("Choose a room, a valid capacity and up to 60 nights.");
  let created = 0;
  for (let i=0; i<count; i++) {
    const date = dateAt(i,start);
    const item = stock(db,room,date);
    if (item.booked_rooms>total) fail("Capacity cannot be lower than confirmed bookings.");
    if (item.id) db.inventory.find(x => x.id === item.id).total_rooms = total;
    else {
      db.inventory.push({id:db.next++, room:room.id, date, total_rooms:total});
      created++;
    }
  }
  return {created,updated:count-created,total:count,room:room.room_name};
}

async function photo(file) {
  if (!file || !["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 1024*1024)
    fail("For the demo, choose a JPG, PNG or WebP under 1 MB.");
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// Narrow adapter for the existing management forms. Unknown routes fail closed.
async function request(method, path, body = {}, params = {}) {
  const db = readTour();
  const parts = path.replace(/^\/(admin-api|v1)\//,"").split("/");
  const [kind, key, action, imageKey] = parts;
  const id = Number(key);
  const row = db[kind]?.find?.(x => x.id === id);
  let data;
  if (kind === "bookings") {
    if (method === "get") return {data:db.bookings};
    if (!row || action !== "cancel" || method !== "delete") fail("Unknown booking");
    row.status = "cancelled";
  } else if (kind === "inventory") {
    if (method === "get") {
      const rooms = db.rooms.filter(r => !params.room_id || r.id === Number(params.room_id));
      const start = params.date_from || dateAt();
      const size = params.date_to ? Math.min(61,nights(start, params.date_to)+1) : 60;
      return {data:rooms.flatMap(r => Array.from({length:size},(_,i) => stock(db,r,dateAt(i,start))))};
    }
    data = setStock(db,body,key === "bulk",id);
  } else if (["rooms","packages","hotels"].includes(kind)) {
    if (action === "images" && row) {
      if (method === "get") return {data:row.images};
      if (method === "delete") row.images = row.images.filter(x => x.id !== Number(imageKey));
      else {
        if (row.images.length >= 4) fail("Demo limit: four photos per listing.");
        const url = await photo(body.get("image"));
        row.images.push({id:db.next++,image_url:url,alt_text:body.get("alt_text")});
      }
    } else if (method === "get") {
      return {data:db[kind].map(x => ({...x,hotel_name:db.hotels.find(h=>h.id===x.hotel)?.name,
        room_name:x.room_name || db.rooms.find(r=>r.id===x.room)?.room_name,
        final_price:kind==="packages" ? dealPrice(x) : undefined}))};
    } else if (method === "delete") {
      if (kind==="hotels" && db.rooms.some(r=>r.hotel===id)) fail("Remove this hotel's rooms first.");
      if (kind==="rooms") {
        if (db.bookings.some(b=>b.room===id && b.status==="confirmed")) fail("Cancel active bookings first.");
        db.inventory = db.inventory.filter(x=>x.room!==id);
        db.packages = db.packages.filter(x=>x.room!==id);
      }
      db[kind] = db[kind].filter(x=>x.id!==id);
    } else {
      const item = {...body};
      if (kind==="rooms") {
        item.hotel=Number(item.hotel);
        if (!db.hotels.some(h=>h.id===item.hotel) || item.total_rooms<1 || item.price_per_night<0) fail("Check the hotel, room count and price.");
        if (row && db.bookings.some(b=>b.room===id && b.status==="confirmed") && item.total_rooms<row.total_rooms)
          fail("Use Inventory to adjust capacity for rooms with active bookings.");
      }
      if (kind==="packages") { item.room=Number(item.room); item.duration_nights=Number(item.duration_nights); }
      if (row) Object.assign(row,item);
      else {
        if (db[kind].length>=30) fail("Restart the demo to add more records.");
        db[kind].unshift({...item,id:db.next++,images:[]});
      }
    }
  } else fail("This action is unavailable in the demo.");
  save(db);
  return {data};
}
export const demoApi = {
  get:(path,options) => request("get",path,null,options?.params),
  put:(path,body) => request("put",path,body),
  patch:(path,body) => request("patch",path,body),
  post:(path,body) => request("post",path,body),
  delete:path => request("delete",path)
};
