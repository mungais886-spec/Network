
import { apiRequest } from "../Services/Api.js";

const AUTH = "/auth";
const FINANCE = "/finance";
const REQUISITIONS = "/requisitions";
const TREASURER = "/treasurer";
const GIVING = "/giving";

function query(params = {}) {
  const search = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, value);
    }
  });

  const text = search.toString();

  return text ? `?${text}` : "";
}

function send(method, body) {
  return { method, body: JSON.stringify(body ?? {}) };
}

export const financeApi = {
  me: () => apiRequest(`${AUTH}/me`),
  logout: () => apiRequest(`${AUTH}/logout`, { method: "POST" }),

  overview: () => apiRequest(`${FINANCE}/overview`),

  summary: (params) =>
    apiRequest(`${FINANCE}/reports/summary${query(params)}`),

  usageReport: (params) =>
    apiRequest(`${FINANCE}/reports/usage${query(params)}`),

  transactions: (params) =>
    apiRequest(`${FINANCE}/transactions${query(params)}`),

  createTransaction: (body) =>
    apiRequest(`${FINANCE}/transactions`, send("POST", body)),

  updateTransaction: (id, body) =>
    apiRequest(`${FINANCE}/transactions/${id}`, send("PUT", body)),

  categories: (params) =>
    apiRequest(`${FINANCE}/categories${query(params)}`),

  createCategory: (body) =>
    apiRequest(`${FINANCE}/categories`, send("POST", body)),

  updateCategory: (id, body) =>
    apiRequest(`${FINANCE}/categories/${id}`, send("PATCH", body)),

  auditLogs: (params) =>
    apiRequest(`${FINANCE}/audit-logs${query(params)}`),

  givingMethods: () =>
    apiRequest(GIVING),

  manageGivingMethods: () =>
    apiRequest(`${GIVING}/manage`),

  createGivingMethod: (body) =>
    apiRequest(GIVING, send("POST", body)),

  updateGivingMethod: (id, body) =>
    apiRequest(`${GIVING}/${id}`, send("PUT", body)),

  updateGivingMethodStatus: (id, is_active) =>
    apiRequest(`${GIVING}/${id}/status`, send("PATCH", { is_active })),

  requisitions: (params) =>
    apiRequest(`${REQUISITIONS}${query(params)}`),

  createRequisition: (body) =>
    apiRequest(REQUISITIONS, send("POST", body)),

  updateRequisition: (id, body) =>
    apiRequest(`${REQUISITIONS}/${id}`, send("PATCH", body)),

  cancelRequisition: (id) =>
    apiRequest(`${REQUISITIONS}/${id}/cancel`, { method: "PATCH" }),

  reviewRequisition: (id, body) =>
    apiRequest(`${REQUISITIONS}/${id}/review`, send("PATCH", body)),

  payRequisition: (id, body) =>
    apiRequest(`${REQUISITIONS}/${id}/pay`, send("PATCH", body)),

  requisitionHistory: (id) =>
    apiRequest(`${REQUISITIONS}/${id}/history`),

  treasurer: () => apiRequest(TREASURER),

  assignTreasurer: (memberId) =>
    apiRequest(TREASURER, send("PUT", { member_id: memberId })),

  removeTreasurer: () =>
    apiRequest(TREASURER, { method: "DELETE" }),
};
