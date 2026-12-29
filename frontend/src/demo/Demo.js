import Nav from "../components/Navbar";
import React, {useEffect, useState} from "react";
import {Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams, useSearchParams} from "react-router-dom";
import Hotels, {StaySearch, fromQuery} from "../pages/Hotels";
import AdminHotels from "../pages/AdminHotels";
import AdminRooms from "../pages/AdminRooms";
import AdminPackages from "../pages/AdminPackages";
import AdminInventory from "../pages/AdminInventory";
import AdminBookings from "../pages/AdminBookings";
import {readTour, clearTour, touchTour, lifetime, demoApi, fits, nights, reserve, money, dealPrice} from "./store";
import "./demo.css";

const sections = {Hotels:AdminHotels, Rooms:AdminRooms, Packages:AdminPackages, Inventory:AdminInventory, Bookings:AdminBookings};

function Overview() {
  const db = readTour();
  const confirmed = db.bookings.filter(b=>b.status==="confirmed");
  return <>
    <h1>Property overview</h1>
    <div className="tour-stats">
      {[[db.hotels.length,"Hotels"],[db.rooms.length,"Room types"],[confirmed.length,"Confirmed stays"],
        [money(confirmed.reduce((sum,b)=>sum+b.total_price,0)),"Booked value"]].map(([value,label])=>
        <div key={label}>{label}<strong>{value}</strong></div>)}
    </div>
    <h2>Try both sides of a booking</h2>
    <div className="tour-stats">
      <Link to="rooms">01 · Add a room →<p>Set the nightly rate and capacity for a hotel.</p></Link>
      <Link to="/demo/hotels">02 · Book as a guest →<p>Choose a stay and confirm with a sample profile.</p></Link>
      <Link to="inventory">03 · Check inventory →<p>Inspect availability for each night of the stay.</p></Link>
    </div>
    <h2>Recent bookings</h2>
    <BookingList rows={db.bookings.slice(0,3)}/>
    <Link to="bookings">Manage all bookings →</Link>
  </>;
}

function Admin() {
  return <main className="rw-wrap tour-content">
    <nav className="tour-tabs" aria-label="Property management">
      <NavLink end to="/demo/admin">Overview</NavLink>
      {Object.keys(sections).map(label=><NavLink key={label} to={"/demo/admin/"+label.toLowerCase()}>{label}</NavLink>)}
    </nav>
    <Routes>
      <Route index element={<Overview/>}/>
      {Object.entries(sections).map(([label,Page])=>
        <Route key={label} path={label.toLowerCase()} element={<Page api={demoApi}/>}/>)}
      <Route path="*" element={<Navigate replace to="/demo/admin"/>}/>
    </Routes>
  </main>;
}

function BookingList({rows,cancel}) {
  return rows.map(b=><article className="tour-row" key={b.id}>
    <div><small>#{b.id} · {b.status.toUpperCase()}</small><h3>{b.hotel_name}</h3>{b.room_name} · {b.num_adults} adults
      <div>{b.check_in} → {b.check_out}</div></div>
    <strong>{money(b.total_price)}</strong>
    {cancel && b.status==="confirmed" && <button onClick={()=>cancel(b.id)}>Cancel booking</button>}
  </article>);
}

function Bookings() {
  const [db,setDb] = useState(readTour);
  const [message,setMessage] = useState(useLocation().state?.message);
  async function cancel(id) {
    if (!window.confirm("Cancel booking #"+id+" and release the room?")) return;
    try {
      await demoApi.delete("/v1/bookings/"+id+"/cancel/");
      setDb(readTour());
      setMessage("Booking #"+id+" cancelled. Availability restored.");
    } catch(e) { setMessage(e.message); }
  }
  return <main className="rw-wrap tour-content">
    <h1>My bookings</h1>
    <p>Sample guest · Aarav Shah · <Link to="/bookings">View my own bookings</Link></p>
    <Link className="tour-action" to="/demo/hotels">Book a stay →</Link>
    <p role="status">{message}</p>
    <BookingList rows={db.bookings} cancel={cancel}/>
    <Link to="/demo/admin/bookings">View as hotel staff →</Link>
  </main>;
}

function Stay() {
  const db = readTour();
  const {id} = useParams();
  const [query,setQuery] = useSearchParams();
  const fields = fromQuery(query);
  const {check_in:start,check_out:end,adults} = fields;
  const count = nights(start,end);
  const navigate = useNavigate();
  const [error,setError] = useState("");
  const hotel = db.hotels.find(h=>h.id===Number(id));
  if (!hotel) return <Navigate replace to="/demo/hotels"/>;
  const rooms = db.rooms.filter(r=>r.hotel===hotel.id && fits(db,r,start,end,adults));
  function book(room,offer,total) {
    if (!window.confirm("Confirm a sample booking for Aarav Shah?\n"+room.room_name+" · "+adults+" adults\n"+start+" → "+end+" · "+money(total)+"\nNo payment or email.")) return;
    try {
      const b = reserve(room.id,offer?.id,start,end,adults);
      navigate("/demo/bookings",{state:{message:"Booking #"+b.id+" confirmed. Check inventory in Admin."}});
    } catch(e) { setError(e.message); }
  }
  return <main className="rw-wrap tour-content">
    <Link to="/demo/hotels">← All stays</Link>
    <h1>{hotel.name}</h1>{hotel.address} · {hotel.city}
    <StaySearch compact key={query.toString()} initial={fields} onSearch={setQuery}/>
    <h2>Available rooms · {count} night{count===1?"":"s"} for {adults}</h2>
    <p role="alert">{error}</p>
    {!rooms.length && <p>No rooms match these dates and guests. Try another search or <Link to="/demo/admin/rooms">add a room</Link>.</p>}
    {rooms.map(room=><article className="tour-row" key={room.id}>
      <img src={room.images[0]?.image_url || hotel.images[0]?.image_url || "/stays/garden.jpg"} alt=""/>
      <div><h3>{room.room_name}</h3>Up to {room.max_adults} adults · {money(room.price_per_night)} per night
        {[null,...db.packages.filter(p=>p.room===room.id && Number(p.duration_nights)===count)].map(offer=>{
          const total = offer ? dealPrice(offer) : count*room.price_per_night;
          return <div key={offer?.id || "base"}><button className="tour-action" onClick={()=>book(room,offer,total)}>
            Book {offer?.name || "room only"} · {money(total)} total</button></div>;
        })}
      </div>
    </article>)}
  </main>;
}

export default function Demo() {
  const navigate = useNavigate();
  const {pathname} = useLocation();
  const [ready] = useState(()=>{try {readTour();return true;} catch {return false;}});
  const [revision,refresh] = useState(0);
  useEffect(()=>{ window.scrollTo(0,0); },[pathname]);
  useEffect(()=>{
    if (!ready) return;
    let timer;
    let expiry = readTour().expires;
    function active() {
      clearTimeout(timer);
      if (Date.now()>=expiry) {
        clearTour();
        navigate("/",{replace:true});
        return;
      }
      touchTour();
      expiry = Date.now()+lifetime;
      timer = setTimeout(active,lifetime);
    }
    active();
    window.addEventListener("pointerdown",active);
    window.addEventListener("keydown",active);
    window.addEventListener("focus",active);
    return ()=>{
      clearTimeout(timer);
      window.removeEventListener("pointerdown",active);
      window.removeEventListener("keydown",active);
      window.removeEventListener("focus",active);
    };
  },[ready,navigate,revision]);
  if (!ready) return <p>Enable browser storage to try the demo. <Link to="/">Back to hotels</Link></p>;
  return <div className="rw-demo">
    <Nav demo/>
    <div className="tour-bar"><div className="rw-wrap">
      <span><b>Sample data</b> · Only in this tab · Resets after 30 minutes idle</span>
      <Link to="/demo/hotels">Guest view</Link>
      <button onClick={()=>{
        if(window.confirm("Reset all sample data in this tab?")) {
          clearTour(); refresh(v=>v+1); navigate("/demo/admin");
        }
      }}>Reset</button>
      <Link to="/">Back to site ↗</Link>
    </div></div>
    <Routes key={revision}>
      <Route index element={<Hotels demo/>}/>
      <Route path="hotels" element={<Hotels demo/>}/>
      <Route path="stays/:id" element={<Stay/>}/>
      <Route path="bookings" element={<Bookings/>}/>
      <Route path="admin/*" element={<Admin/>}/>
      <Route path="*" element={<Navigate replace to="/demo"/>}/>
    </Routes>
  </div>;
}
