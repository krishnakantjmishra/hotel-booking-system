import {clearTour,dateAt,demoApi,fits,readTour,reserve,stock} from "./store";

beforeEach(clearTour);

test("a new room can be booked, protected from overbooking and released",async()=>{
  await demoApi.post("/admin-api/rooms/",{hotel:1,room_name:"Loft",price_per_night:2500,total_rooms:1,max_adults:2});
  const room=readTour().rooms[0];
  const booking=reserve(room.id,null,dateAt(),dateAt(2),2);
  expect(booking.total_price).toBe(5000);
  expect(stock(readTour(),room,dateAt(1)).available_rooms).toBe(0);
  expect(fits(readTour(),room,dateAt(2),dateAt(3),2)).toBe(true);
  expect(()=>reserve(room.id,null,dateAt(1),dateAt(3),1)).toThrow();
  await expect(demoApi.post("/admin-api/inventory/",{room:room.id,date:dateAt(),total_rooms:0})).rejects.toThrow();
  await demoApi.delete("/v1/bookings/"+booking.id+"/cancel/");
  expect(fits(readTour(),room,dateAt(),dateAt(2),2)).toBe(true);
});

test("packages enforce duration and expiry restores the original sample data",()=>{
  const now=jest.spyOn(Date,"now");
  try {
    expect(()=>reserve(1,1,dateAt(),dateAt(2),2)).toThrow();
    expect(reserve(1,1,dateAt(),dateAt(1),2).total_price).toBe(5450);
    expect(readTour().bookings).toHaveLength(3);
    now.mockReturnValue(readTour().expires+1);
    expect(readTour().bookings).toHaveLength(2);
  } finally { now.mockRestore(); }
});
