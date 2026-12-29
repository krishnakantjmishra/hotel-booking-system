import React, { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ArrowBack from "@mui/icons-material/ArrowBack";
import ArrowForward from "@mui/icons-material/ArrowForward";
import ArrowOutward from "@mui/icons-material/ArrowOutward";
import CalendarTodayOutlined from "@mui/icons-material/CalendarTodayOutlined";
import ExpandMore from "@mui/icons-material/ExpandMore";
import LocationOnOutlined from "@mui/icons-material/LocationOnOutlined";
import PeopleOutline from "@mui/icons-material/PeopleOutline";
import Search from "@mui/icons-material/Search";
import StarRounded from "@mui/icons-material/StarRounded";
import DashboardOutlined from "@mui/icons-material/DashboardOutlined";
import LuggageOutlined from "@mui/icons-material/LuggageOutlined";
import GitHub from "@mui/icons-material/GitHub";
import Check from "@mui/icons-material/Check";
import HotelOutlined from "@mui/icons-material/HotelOutlined";
import api from "../api/axios";
import Nav, { Brand } from "../components/Navbar";
import { dateAt, fits, money, readTour } from "../demo/store";
import "./stays.css";

const slides = [
  ["udaipur","Udaipur, Rajasthan"], ["goa","Candolim, Goa"], ["ocean","Goa, India"]
];
export function StaySearch({onSearch,initial,compact=false}) {
  const [fields,set] = useState(initial);
  const change = (key,value) => set(old=>({...old,[key]:value,
    ...(key==="check_in" && value>=old.check_out ? {check_out:dateAt(1,value)} : {})}));
  return <form className={"rw-search"+(compact?" compact":"")} onSubmit={e=>{e.preventDefault();onSearch(fields);}}>
    {!compact && <label><LocationOnOutlined/><span>Destination
      <input aria-label="Destination" placeholder="Where to?" value={fields.city}
        onChange={e=>change("city",e.target.value)} /></span></label>}
    {["check_in","check_out"].map((k,i)=><label key={k}><CalendarTodayOutlined/>
      <span>{i?"Check-out":"Check-in"}
      <input type="date" required min={i?dateAt(1,fields.check_in||dateAt()):dateAt()}
        max={i?dateAt(60,fields.check_in||dateAt()):undefined}
        value={fields[k]} onChange={e=>change(k,e.target.value)}/></span></label>)}
    <label><PeopleOutline/><span>Guests
      <select value={fields.adults} onChange={e=>change("adults",Number(e.target.value))}>
        {[1,2,3,4,5,6].map(n=><option key={n} value={n}>{n} adult{n>1?"s":""}</option>)}
      </select></span></label>
    <button className="rw-primary"><Search/> Search</button>
  </form>;
}

export function fromQuery(query) {
  const start = query.get("check_in") || dateAt();
  return {city:query.get("city")||"", check_in:start, check_out:query.get("check_out")||dateAt(1,start),
    adults:Number(query.get("adults"))||2};
}

async function pages(path, params, signal) {
  const rows = [];
  for(let page=1; ;page++) {
    const {data} = await api.get(path,{params:{...params,page},signal,timeout:90000});
    rows.push(...(data.results || data));
    if(!data.next) return rows;
  }
}

export default function Hotels({demo=false}) {
  const [query,setQuery] = useSearchParams();
  const [slide,setSlide] = useState(0);
  const [hotels,setHotels] = useState([]);
  const [state,setState] = useState("loading");
  const [retry,setRetry] = useState(0);
  const [sort,setSort] = useState("featured");
  const [about,showAbout] = useState(false);
  const results = useRef(null);
  const searched = query.has("check_in");
  const filter = fromQuery(query);
  const prefix = demo ? "/demo" : "";
  useEffect(()=>{
    const controller = new AbortController();
    const {signal} = controller;
    const values = fromQuery(query);
    const {city,check_in,check_out,adults} = values;
    setState("loading");
    async function load() {
      const db = demo && readTour();
      let rows = demo ? db.hotels : await pages("/v1/hotels/",{},signal);
      if(searched) {
        rows=rows.filter(h=>(h.city+" "+h.name).toLowerCase().includes(city.trim().toLowerCase()));
        const matches=await Promise.all(rows.map(async h=>{
          const rooms = demo ? db.rooms.filter(r=>r.hotel===h.id && fits(db,r,check_in,check_out,adults))
            : (await pages("/v1/hotels/"+h.id+"/rooms/",{check_in,check_out},signal))
              .filter(r=>r.is_available && r.max_adults>=adults && (!r.max_guests || r.max_guests>=adults));
          return rooms.length ? {...h,price_min:Math.min(...rooms.map(r=>Number(r.price_per_night)))} : null;
        }));
        rows=matches.filter(Boolean);
      }
      if(!signal.aborted){setHotels(rows);setState("ready");}
    }
    load().catch(()=>{if(!signal.aborted)setState("error");});
    return ()=>controller.abort();
  },[demo,query,retry,searched]);
  const ordered=[...hotels];
  if(sort==="price") ordered.sort((a,b)=>a.price_min-b.price_min);
  if(sort==="rating") ordered.sort((a,b)=>b.rating-a.rating);
  const step = delta=>setSlide((slide+delta+slides.length)%slides.length);
  return <div className="rw">
    {!demo && <Nav/>}
    <main className="rw-wrap">
      <section className="rw-hero" style={{backgroundImage:"linear-gradient(90deg,rgba(6,29,35,.77),rgba(7,22,28,.3) 52%,transparent 87%),url(/stays/"+slides[slide][0]+".jpg)"}}>
        <div className="rw-intro">
          <div className="rw-eyebrow">Handpicked stays in India</div>
          <h1>Find your kind<br/>of <em>getaway.</em></h1>
          {!demo ? <Link to="/demo/stays/1">Try a sample booking <ArrowOutward/></Link>
            : <Link to="/demo/admin">Manage these stays <ArrowOutward/></Link>}
        </div>
        <div className="rw-slides">
          <span><LocationOnOutlined/>{slides[slide][1]}</span>
          <button aria-label="Previous photo" onClick={()=>step(-1)}><ArrowBack/></button>
          <button aria-label="Next photo" onClick={()=>step(1)}><ArrowForward/></button>
        </div>
      </section>
      <StaySearch key={query.toString()} initial={filter} onSearch={fields=>{
        setQuery(fields);results.current.scrollIntoView({behavior:"smooth",block:"start"});
      }}/>
      <section ref={results} className="rw-results" aria-live="polite">
        <div className="rw-row">
          <h2>{searched?"Available stays":"Featured stays"}</h2>
          <label className="rw-sort"><select aria-label="Sort hotels" value={sort} onChange={e=>setSort(e.target.value)}>
            <option value="featured">Recommended</option><option value="price">Lowest price</option>
            <option value="rating">Highest rated</option></select><ExpandMore/></label>
        </div>
        {searched && <div className="rw-filter">{filter.city||"All destinations"} · {filter.check_in} – {filter.check_out} · {filter.adults} adult{filter.adults>1?"s":""}
          <button onClick={()=>setQuery({})}>Clear search</button></div>}
        {state==="loading" ? <div className="rw-cards" aria-label="Loading hotels">{[1,2,3].map(i=><div className="rw-loading" key={i}/>)}</div> :
         state==="error" ? <p>We couldn’t load these stays. <button onClick={()=>setRetry(retry+1)}>Retry</button> or <Link to="/demo">try sample stays</Link>.</p> :
         !ordered.length ? <p>No matches. Try different dates or fewer guests.</p> :
         <div className="rw-cards">{ordered.map(h=>{
           const src=h.images?.find(i=>i.is_primary)?.image_url||h.images?.[0]?.image_url;
           return <Link key={h.id} className="rw-card" to={prefix+(demo?"/stays/":"/hotels/")+h.id+"?"+new URLSearchParams(filter)}>
            <div className="rw-photo">
              <HotelOutlined/>
              {src && <img src={src} alt={h.name} onError={e=>{e.target.hidden=true;}}/>}
              {!!Number(h.rating) && <span><StarRounded/>{Number(h.rating).toFixed(1)}</span>}
            </div>
            <div className="rw-card-info">
              <small><LocationOnOutlined/>{h.city}</small>
              <h3>{h.name}</h3>
              <div className="rw-row"><span>From <strong>{money(h.price_min)}</strong> / night</span><ArrowForward/></div>
            </div>
           </Link>;
         })}</div>}
      </section>
      {!demo && <section className="rw-tour">
        <div><h2>Try both sides of a stay</h2><p>Book as a guest, then manage the same reservation as hotel staff. No account needed.</p></div>
        <Link to="/demo/bookings"><LuggageOutlined/> Sample bookings</Link>
        <Link to="/demo/admin"><DashboardOutlined/> Explore admin <ArrowOutward/></Link>
      </section>}
      <footer className="rw-foot"><Brand to={prefix+"/"}/>
        <button onClick={()=>showAbout(!about)} aria-expanded={about}>About this project <ExpandMore/></button>
        <a href="https://github.com/krishnakantjmishra/hotel-booking-system" target="_blank" rel="noreferrer"><GitHub/> Source code</a>
        <a href="https://kkm-portfolio-five.vercel.app/" target="_blank" rel="noreferrer">Krishnakant Mishra <ArrowOutward/></a>
      </footer>
      {about && <section className="rw-about"><h2>How Roamwell works</h2>
        <p><Check/> React on Vercel calls Django REST Framework for hotels, guest bookings and staff tools.</p>
        <p><Check/> Django consults FastAPI on Render for availability. Supabase hosts PostgreSQL and photos.</p>
        <p><Check/> The tour uses sample data in this browser tab. It sends no bookings or emails.</p>
        <a href="https://hotel-booking-availability.onrender.com/docs" target="_blank" rel="noreferrer">Availability API documentation ↗</a>
      </section>}
    </main>
  </div>;
}
