// Source: research/04_rules_vs_code.md & research/10_architecture.md (D-08)

/**
 * Configuration flags for D-08 subtle parity bugs between Godot c958c57 and live gameplay.
 * - false: exact Godot c958c57 parity (for golden/playbook regression).
 * - true: recommended gameplay fixes (exposure monthly decay without dark & outcast +2 physique check bonus).
 */
export interface PortBehaviorOptions {
  enableExposureMonthlyDecayFix: boolean;
  enableOutcastPhysiqueBonusFix: boolean;
}

export const DEFAULT_PORT_OPTIONS: PortBehaviorOptions = {
  enableExposureMonthlyDecayFix: true,
  enableOutcastPhysiqueBonusFix: true,
};

export const GODOT_PARITY_PORT_OPTIONS: PortBehaviorOptions = {
  enableExposureMonthlyDecayFix: false,
  enableOutcastPhysiqueBonusFix: false,
};
