import {
  LayoutDashboard, Package, ShoppingCart, Truck, Warehouse, Users, History,
} from "lucide-react";

export const nav = {
  Overview: LayoutDashboard,
  Inventory: Package,
  Sales: ShoppingCart,
  Purchases: Truck,
  Suppliers: Warehouse,
  Team: Users,
  Activity: History,
};

export const actions = {
  Inventory: "Add product",
  Sales: "Record sale",
  Purchases: "New order",
  Suppliers: "Add supplier",
  Team: "Add staff",
};
