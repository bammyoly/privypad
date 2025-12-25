import React from "react";
import { Routes, Route } from "react-router-dom";
import Home from "../pages/Home";
import Contests from "../pages/Contests";
import CreateContest from "../pages/CreateContest";
import ViewContest from "../pages/ViewContest";
import FAQ from "../pages/faq";

const RouterConfig = () => {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/contests" element={<Contests />} />
      <Route path="/create" element={<CreateContest />} /> 
      <Route path="/contest/:slugHash" element={<ViewContest />} />
      <Route path="/faq" element={<FAQ />} />
    </Routes>
  );
};

export default RouterConfig;