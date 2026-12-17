import ReactDOM from "react-dom/client";
import { Provider } from "react-redux";
import { makeStore, loadState } from "./store/store.js";
import App from "./App.jsx";
import "./App.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <Provider store={makeStore(loadState())}><App /></Provider>
);
