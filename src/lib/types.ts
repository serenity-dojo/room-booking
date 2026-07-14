export interface Room {
  id: number;
  name: string;
  capacity: number;
  location: string;
}

export interface Booking {
  id: number;
  roomId: number;
  bookedBy: string;
  startTime: string;
  endTime: string;
  createdAt: string;
}

export interface BookingWithRoom extends Booking {
  roomName: string;
}

export interface CreateBookingInput {
  roomId: number;
  bookedBy: string;
  startTime: string;
  endTime: string;
}
