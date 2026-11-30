import hashlib
import json
from typing import Dict, Tuple, List, Optional
import numpy as np
import pandas as pd
import pvlib
from pvlib.location import Location
from pvlib import irradiance

from schemas import SolarSystemParams


class SolarModelEngine:
    """
    Scientific solar energy model using pvlib.
    Computes plane-of-array (POA) irradiance and modeled average daily electrical energy
    across 12 representative days (15th of each month) using the Ineichen clear-sky model
    and isotropic transposition model.
    """

    def __init__(self):
        # Cache precomputed solar geometry and clearsky irradiance by configuration hash
        self._cache: Dict[str, Dict] = {}

    def _get_config_hash(self, params: SolarSystemParams) -> str:
        data = {
            "lat": params.latitude,
            "lon": params.longitude,
            "tz": params.timezone,
            "alt": params.altitude,
            "turb": params.linke_turbidity,
            "year": params.model_year,
            "step": params.timestep_minutes,
        }
        return hashlib.md5(json.dumps(data, sort_keys=True).encode()).hexdigest()

    def get_precomputed_data(self, params: SolarSystemParams) -> Dict:
        key = self._get_config_hash(params)
        if key in self._cache:
            return self._cache[key]

        loc = Location(
            latitude=params.latitude,
            longitude=params.longitude,
            tz=params.timezone,
            altitude=params.altitude,
            name="SimulationSite",
        )

        all_times = []
        for month in range(1, 13):
            # 15th of each month
            start_str = f"{params.model_year}-{month:02d}-15 00:00:00"
            end_str = f"{params.model_year}-{month:02d}-15 23:59:00"
            times = pd.date_range(
                start=start_str,
                end=end_str,
                freq=f"{params.timestep_minutes}min",
                tz=params.timezone,
            )
            all_times.append(times)

        combined_times = pd.DatetimeIndex(np.concatenate([t.values for t in all_times]), tz=params.timezone)

        # Solar position
        solar_pos = loc.get_solarposition(combined_times)
        apparent_zenith = solar_pos["apparent_zenith"].values
        apparent_elevation = solar_pos["apparent_elevation"].values
        solar_azimuth = solar_pos["azimuth"].values

        # Clear-sky irradiance (Ineichen model with Linke turbidity)
        # pvlib get_clearsky supports linke_turbidity
        clearsky = loc.get_clearsky(
            combined_times,
            model="ineichen",
            linke_turbidity=params.linke_turbidity,
        )
        dni = clearsky["dni"].values
        ghi = clearsky["ghi"].values
        dhi = clearsky["dhi"].values

        # Day mask: only consider when sun is above horizon
        daylight_mask = apparent_elevation > 0.0

        # Group indices per representative day (each day has 24 * 60 / timestep points)
        points_per_day = int((24 * 60) / params.timestep_minutes)

        cached_data = {
            "times": combined_times,
            "solar_zenith": apparent_zenith,
            "solar_elevation": apparent_elevation,
            "solar_azimuth": solar_azimuth,
            "dni": dni,
            "ghi": ghi,
            "dhi": dhi,
            "daylight_mask": daylight_mask,
            "points_per_day": points_per_day,
            "num_days": 12,
            "delta_t_hours": params.timestep_minutes / 60.0,
        }
        self._cache[key] = cached_data
        return cached_data

    def evaluate_orientation(
        self,
        tilt: float,
        azimuth: float,
        params: SolarSystemParams,
    ) -> Dict[str, float]:
        """
        Evaluate modeled daily electrical energy generation (kWh/day)
        and component breakdowns for a specific panel orientation (tilt, azimuth).
        """
        data = self.get_precomputed_data(params)

        solar_zenith = data["solar_zenith"]
        solar_azimuth = data["solar_azimuth"]
        dni = data["dni"]
        ghi = data["ghi"]
        dhi = data["dhi"]
        day_mask = data["daylight_mask"]
        delta_t = data["delta_t_hours"]
        num_days = data["num_days"]

        # Vectorized isotropic total irradiance transposition
        # get_total_irradiance:
        # returns DataFrame/Dict of poa_global, poa_direct, poa_diffuse, poa_sky_diffuse, poa_ground_diffuse
        poa = irradiance.get_total_irradiance(
            surface_tilt=tilt,
            surface_azimuth=azimuth,
            solar_zenith=solar_zenith,
            solar_azimuth=solar_azimuth,
            dni=dni,
            ghi=ghi,
            dhi=dhi,
            albedo=params.ground_albedo,
            model="isotropic",
        )

        def _to_arr(val):
            return val.values if hasattr(val, "values") else np.asarray(val)

        poa_global = np.nan_to_num(_to_arr(poa["poa_global"]))
        poa_direct = np.nan_to_num(_to_arr(poa["poa_direct"]))
        poa_sky_diffuse = np.nan_to_num(_to_arr(poa["poa_sky_diffuse"]))
        poa_ground_diffuse = np.nan_to_num(_to_arr(poa["poa_ground_diffuse"]))

        # Zero out night values
        poa_global[~day_mask] = 0.0
        poa_direct[~day_mask] = 0.0
        poa_sky_diffuse[~day_mask] = 0.0
        poa_ground_diffuse[~day_mask] = 0.0

        # Electrical power P_t = G_POA,t * Area * Efficiency (Watts)
        factor = params.panel_area_m2 * params.panel_efficiency

        power_global = poa_global * factor
        power_direct = poa_direct * factor
        power_sky = poa_sky_diffuse * factor
        power_ground = poa_ground_diffuse * factor

        # Integrate total energy in Wh: sum(P_t * delta_t_hours)
        total_energy_wh = np.sum(power_global) * delta_t
        beam_energy_wh = np.sum(power_direct) * delta_t
        diffuse_energy_wh = np.sum(power_sky) * delta_t
        ground_energy_wh = np.sum(power_ground) * delta_t

        # Average daily energy in kWh/day
        daily_kwh = (total_energy_wh / 1000.0) / num_days
        beam_kwh = (beam_energy_wh / 1000.0) / num_days
        diffuse_kwh = (diffuse_energy_wh / 1000.0) / num_days
        ground_kwh = (ground_energy_wh / 1000.0) / num_days

        # Mean daylight POA global irradiance (W/m^2)
        day_points = np.count_nonzero(day_mask)
        mean_poa = float(np.sum(poa_global) / max(day_points, 1))

        return {
            "energy_kwh_per_day": float(round(daily_kwh, 4)),
            "beam_component_kwh": float(round(beam_kwh, 4)),
            "diffuse_component_kwh": float(round(diffuse_kwh, 4)),
            "ground_component_kwh": float(round(ground_kwh, 4)),
            "poa_global_mean_irradiance": float(round(mean_poa, 2)),
        }

    def evaluate_batch(
        self,
        tilts: np.ndarray,
        azimuths: np.ndarray,
        params: SolarSystemParams,
    ) -> np.ndarray:
        """
        Fast evaluation for array of orientations (e.g., all particles in PSO iteration).
        tilts: 1D array of shape (N,)
        azimuths: 1D array of shape (N,)
        returns: 1D array of energy_kwh_per_day of shape (N,)
        """
        results = np.zeros(len(tilts), dtype=float)
        for i in range(len(tilts)):
            res = self.evaluate_orientation(tilts[i], azimuths[i], params)
            results[i] = res["energy_kwh_per_day"]
        return results

    def get_solar_paths(
        self,
        params: SolarSystemParams,
        months: List[int] = [3, 6, 9, 12],
    ) -> List[Dict]:
        """
        Compute solar paths (elevation and azimuth hourly) for representative days.
        Useful for 3D sun position and solar path diagram.
        """
        loc = Location(
            latitude=params.latitude,
            longitude=params.longitude,
            tz=params.timezone,
            altitude=params.altitude,
        )

        paths = []
        month_names = {
            1: "Jan", 2: "Feb", 3: "Mar (Equinox)", 4: "Apr", 5: "May", 6: "Jun (Solstice)",
            7: "Jul", 8: "Aug", 9: "Sep (Equinox)", 10: "Oct", 11: "Nov", 12: "Dec (Solstice)"
        }

        for m in months:
            times = pd.date_range(
                start=f"{params.model_year}-{m:02d}-15 05:00:00",
                end=f"{params.model_year}-{m:02d}-15 19:00:00",
                freq="30min",
                tz=params.timezone,
            )
            sp = loc.get_solarposition(times)
            points = []
            for t, row in sp.iterrows():
                elev = float(row["apparent_elevation"])
                if elev > -2.0:
                    points.append({
                        "time": t.strftime("%H:%M"),
                        "elevation": round(elev, 2),
                        "azimuth": round(float(row["azimuth"]), 2),
                    })
            paths.append({
                "month": m,
                "name": month_names.get(m, f"Month {m}"),
                "points": points,
            })
        return paths


# Global singleton instance
solar_engine = SolarModelEngine()
