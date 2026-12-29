import React, {useEffect, useState} from "react";
import {Link, Navigate, NavLink, Route, Routes} from "react-router-dom";
import {Alert, Button, LinearProgress} from "@mui/material";
import ArrowForward from "@mui/icons-material/ArrowForward";
import ApartmentOutlined from "@mui/icons-material/ApartmentOutlined";
import BedOutlined from "@mui/icons-material/BedOutlined";
import EventAvailableOutlined from "@mui/icons-material/EventAvailableOutlined";
import PaymentsOutlined from "@mui/icons-material/PaymentsOutlined";
import AdminHotels from "./AdminHotels";
import AdminRooms from "./AdminRooms";
import AdminPackages from "./AdminPackages";
import AdminInventory from "./AdminInventory";
import AdminBookings from "./AdminBookings";
import liveApi from "../api/axios";
import {demoApi, money} from "../demo/store";
import "../demo/demo.css";

const sections = {Hotels:AdminHotels, Rooms:AdminRooms, Packages:AdminPackages, Inventory:AdminInventory, Bookings:AdminBookings};

async function summary(api, signal) {
  const get = async path => (await api.get(path, {signal})).data;
  const [hotels, rooms, bookings] = await Promise.all([
    get("/admin-api/hotels/"), get("/admin-api/rooms/"), get("/v1/bookings/admin/")
  ]);
  const count = data => data.count ?? (data.results || data).length;
  const confirmed = bookings.filter(b => b.status === "confirmed");
  const value = confirmed.reduce((sum,b) => sum + Math.round(Number(b.total_price)*100), 0);
  return {
    stats: [
      ["Hotels", count(hotels), "hotels", ApartmentOutlined],
      ["Room types", count(rooms), "rooms", BedOutlined],
      ["Confirmed stays", confirmed.length, "bookings", EventAvailableOutlined],
      ["Booked value", money(value/100), "bookings", PaymentsOutlined]
    ],
    recent: bookings.slice(0, 4)
  };
}

function Overview({api, base, demo}) {
  const [data,setData] = useState(null);
  const [failed,setFailed] = useState(false);
  const [retry,setRetry] = useState(0);
  useEffect(()=>{
    const controller = new AbortController();
    const {signal} = controller;
    setFailed(false);
    summary(api,signal).then(result=>{
      if (!signal.aborted) setData(result);
    }).catch(()=>{ if (!signal.aborted) setFailed(true); });
    return ()=>controller.abort();
  },[api,retry]);

  return <>
    <h1>Property overview</h1>
    {failed ? <Alert severity="error" action={<Button variant="text" onClick={()=>setRetry(v=>v+1)}>Retry</Button>}>
      Couldn't load property totals. You can still open individual sections.
    </Alert> : !data ? <LinearProgress aria-label="Loading property totals"/> :
      <div className="tour-stats property-metrics">
        {data.stats.map(([label,value,path,Icon])=>
          <Link key={label} to={base+"/"+path}>
            <span>{label}<Icon fontSize="small"/></span><strong>{value}</strong>
          </Link>)}
      </div>}
    <h2>{demo ? "Try both sides of a booking" : "Quick actions"}</h2>
    <div className="tour-stats">
      <Link to={base+"/rooms"}>Manage rooms <ArrowForward/><p>Set nightly rates and guest capacity.</p></Link>
      {demo ? <Link to="/demo/hotels">Book as a guest <ArrowForward/><p>Choose a stay with a sample guest profile.</p></Link>
        : <Link to={base+"/packages"}>Manage packages <ArrowForward/><p>Review offers, discounts and stay lengths.</p></Link>}
      <Link to={base+"/inventory"}>Check inventory <ArrowForward/><p>Review availability and adjust nightly limits.</p></Link>
    </div>
    {data && <>
      <div className="property-heading"><h2>Recent bookings</h2><Link to={base+"/bookings"}>View all →</Link></div>
      {!data.recent.length ? <p>No reservations yet.</p> : <div className="property-list">
        {data.recent.map(b=><Link key={b.id} to={base+"/bookings"}>
          <span><small>#{b.id} · {b.room_name}</small><b>{b.hotel_name}</b></span>
          <span>{b.check_in} → {b.check_out}</span>
          <span className="property-status" data-status={b.status}>{b.status}</span>
          <strong>{money(b.total_price)}</strong>
        </Link>)}
      </div>}
    </>}
  </>;
}

export default function AdminDashboard({demo=false}) {
  const base = demo ? "/demo/admin" : "/admin-ui";
  const api = demo ? demoApi : liveApi;
  return <main className="rw-wrap tour-content property">
    <nav className="tour-tabs" aria-label="Property management">
      <NavLink end to={base}>Overview</NavLink>
      {Object.keys(sections).map(label=><NavLink key={label} to={base+"/"+label.toLowerCase()}>{label}</NavLink>)}
    </nav>
    <Routes>
      <Route index element={<Overview api={api} base={base} demo={demo}/>}/>
      {Object.entries(sections).map(([label,Page])=>
        <Route key={label} path={label.toLowerCase()} element={<Page api={api}/>}/>)}
      <Route path="*" element={<Navigate replace to={base}/>}/>
    </Routes>
  </main>;
}
