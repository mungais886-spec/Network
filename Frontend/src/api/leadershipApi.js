
import { apiRequest } from "../Services/Api.js";

const LEADERSHIP = "/leadership";
const EVENTS = "/events";

export const leadershipApi = {
  getMyDashboard() {
    return apiRequest(`${LEADERSHIP}/my-dashboard`);
  },

  getMembers() {
    return apiRequest(`${LEADERSHIP}/members`);
  },

  getEvents() {
    return apiRequest(EVENTS);
  },

  getEventRegistrations(eventId) {
    return apiRequest(`${EVENTS}/${eventId}/registrations`);
  },
};
