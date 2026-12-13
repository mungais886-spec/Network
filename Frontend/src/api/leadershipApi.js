
import { apiRequest } from "../Services/Api.js";

const LEADERSHIP = "/leadership";

export const leadershipApi = {
  getMyDashboard() {
    return apiRequest(`${LEADERSHIP}/my-dashboard`);
  },
};
