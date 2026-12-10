import React from "react"

const ViewLoader = ({ label = "Carregando..." }) => (
  <div
    className="d-flex flex-column align-items-center justify-content-center py-5 text-muted"
    role="status"
    aria-live="polite"
    style={{ minHeight: "240px" }}
  >
    <div className="spinner-border spinner-border-sm text-info mb-2" aria-hidden="true" />
    <small>{label}</small>
  </div>
)

export default ViewLoader