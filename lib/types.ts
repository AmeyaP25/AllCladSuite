export type Department = { id: string; name: string; sort: number };
export type Workstation = { id: number; department_id: string; code: string; name: string; sort: number };

export type Tier = {
  id: string;
  name: string;
  short_name: string;
  sort: number;
  min_months: number;
  description: string | null;
  goals: string[];
};

export type TrainingModule = {
  id: number;
  code: string;
  tier_id: string;
  department_id: string | null;
  title: string;
  category: string;
  delivery: string;
  duration_hours: number;
  required: boolean;
  recert_months: number | null;
  due_days: number;
  trainer_role: string | null;
  description: string | null;
  objectives: string[];
  assessment: string | null;
  reference: string | null;
  sort: number;
};

export type Employee = {
  id: number;
  emp_no: string;
  first_name: string;
  last_name: string;
  department_id: string;
  job_title: string;
  hire_date: string;
  shift: string;
  status: string;
  supervisor: string | null;
  is_trainer: boolean;
  notes: string | null;
  profile_id: string | null;
};

export type TrainingStatus = "Assigned" | "In Progress" | "Completed" | "Waived";
export type EffectiveStatus = TrainingStatus | "Overdue" | "Expired";

export type EmployeeTraining = {
  id: number;
  employee_id: number;
  module_id: number;
  status: TrainingStatus;
  assigned_on: string;
  due_on: string | null;
  completed_on: string | null;
  expires_on: string | null;
  trainer: string | null;
  score: number | null;
  notes: string | null;
  module_code: string;
  module_title: string;
  category: string;
  delivery: string;
  duration_hours: number;
  tier_id: string;
  tier_name: string;
  tier_sort: number;
  module_department: string | null;
  emp_no: string;
  first_name: string;
  last_name: string;
  department_id: string;
  job_title: string;
  shift: string;
  hire_date: string;
  effective_status: EffectiveStatus;
};

export type SkillRating = { employee_id: number; workstation_id: number; level: number; rated_on: string; rated_by: string | null };

export type Recipe = {
  id: number;
  code: string;
  name: string;
  ply: number;
  layers: string;
  core: string;
  product_line: string | null;
  density_lb_in3: number;
  color: string;
  active: boolean;
};

export type Location = {
  id: number;
  code: string;
  zone: string;
  rack: string | null;
  bay: string | null;
  level: string | null;
  capacity: number;
  description: string | null;
  active: boolean;
  sheets_on_hand: number;
  batches_on_hand: number;
};

export type SheetStatus = "In Stock" | "Reserved" | "Used" | "Scrapped";

export type CutSheet = {
  id: number;
  tag_no: string;
  recipe_id: number;
  gauge_in: number;
  width_in: number;
  length_in: number;
  quantity: number;
  original_qty: number;
  location_id: number | null;
  status: SheetStatus;
  condition: string;
  source_order: string | null;
  heat_lot: string | null;
  reserved_for: string | null;
  received_on: string;
  received_by: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  recipe_code: string;
  recipe_name: string;
  ply: number;
  layers: string;
  core: string;
  recipe_color: string;
  location_code: string | null;
  location_zone: string | null;
  weight_each_lb: number;
  weight_total_lb: number;
  age_days: number;
};

export type TxnType = "RECEIVE" | "USE" | "SCRAP" | "MOVE" | "RESERVE" | "UNRESERVE" | "ADJUST";

export type SheetTxn = {
  id: number;
  sheet_id: number;
  txn_type: TxnType;
  qty: number;
  order_no: string | null;
  reason: string | null;
  from_location_id: number | null;
  to_location_id: number | null;
  performed_by: string | null;
  notes: string | null;
  created_at: string;
  tag_no: string;
  recipe_code: string;
  gauge_in: number;
  width_in: number;
  length_in: number;
  from_location: string | null;
  to_location: string | null;
  weight_lb: number;
};
