#!/usr/bin/env python3
"""
Comprehensive backend API testing for CS2 Tournament Admin Panel
Tests all major endpoints and workflows
"""
import requests
import sys
import time
from datetime import datetime

BASE_URL = "https://cs2-tourney-hub-3--8rp8xb21.preview.emergentagent.com/api"

class CS2TournamentTester:
    def __init__(self):
        self.base_url = BASE_URL
        self.tests_run = 0
        self.tests_passed = 0
        self.tournament_id = None
        self.team_ids = []
        self.match_id = None
        self.server_id = None
        self.preset_id = None
        
    def log(self, msg, level="INFO"):
        """Log test messages"""
        print(f"[{level}] {msg}")
        
    def test(self, name, method, endpoint, expected_status, data=None, params=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        self.tests_run += 1
        self.log(f"Testing {name}...", "TEST")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=10)
            elif method == 'PATCH':
                response = requests.patch(url, json=data, headers=headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)
            else:
                self.log(f"Unknown method: {method}", "ERROR")
                return False, {}
                
            success = response.status_code == expected_status
            
            if success:
                self.tests_passed += 1
                self.log(f"✅ PASSED - Status: {response.status_code}", "PASS")
            else:
                self.log(f"❌ FAILED - Expected {expected_status}, got {response.status_code}", "FAIL")
                try:
                    self.log(f"Response: {response.text[:200]}", "DEBUG")
                except:
                    pass
                    
            try:
                return success, response.json() if response.text else {}
            except:
                return success, {}
                
        except Exception as e:
            self.log(f"❌ FAILED - Error: {str(e)}", "FAIL")
            return False, {}
    
    def test_health(self):
        """Test health endpoint"""
        success, data = self.test("Health Check", "GET", "", 200)
        return success
    
    def test_create_tournament(self):
        """Test tournament creation"""
        tournament_data = {
            "name": f"TEST_Tournament_{int(time.time())}",
            "format": "double",
            "third_place": True,
            "gf_reset": False,
            "default_bo": 3,
            "bo_cfg": {"U1": 1, "L1": 1, "GF": 5},
            "map_pool": ["de_mirage", "de_dust2", "de_inferno", "de_nuke", "de_overpass", "de_vertigo", "de_ancient"],
            "players_per_team": 5,
            "veto_timer": 45
        }
        success, data = self.test("Create Tournament", "POST", "tournaments", 200, tournament_data)
        if success and data.get("id"):
            self.tournament_id = data["id"]
            self.log(f"Tournament ID: {self.tournament_id}", "INFO")
        return success
    
    def test_get_tournament(self):
        """Test getting tournament details"""
        if not self.tournament_id:
            self.log("No tournament ID available", "SKIP")
            return False
        success, data = self.test("Get Tournament", "GET", f"tournaments/{self.tournament_id}", 200)
        return success
    
    def test_list_tournaments(self):
        """Test listing tournaments"""
        success, data = self.test("List Tournaments", "GET", "tournaments", 200)
        return success
    
    def test_create_teams(self):
        """Test creating teams"""
        if not self.tournament_id:
            self.log("No tournament ID available", "SKIP")
            return False
        
        teams = [
            {
                "name": f"TEST_Team_Alpha_{int(time.time())}",
                "tag": "ALPH",
                "players": [
                    {"nickname": "player1", "steam_id": "76561198000000001", "role": "captain"},
                    {"nickname": "player2", "steam_id": "76561198000000002", "role": "player"},
                    {"nickname": "player3", "steam_id": "76561198000000003", "role": "player"},
                    {"nickname": "player4", "steam_id": "76561198000000004", "role": "player"},
                    {"nickname": "player5", "steam_id": "76561198000000005", "role": "player"}
                ],
                "status": "active"
            },
            {
                "name": f"TEST_Team_Beta_{int(time.time())}",
                "tag": "BETA",
                "players": [
                    {"nickname": "player6", "steam_id": "76561198000000006", "role": "captain"},
                    {"nickname": "player7", "steam_id": "76561198000000007", "role": "player"},
                    {"nickname": "player8", "steam_id": "76561198000000008", "role": "player"},
                    {"nickname": "player9", "steam_id": "76561198000000009", "role": "player"},
                    {"nickname": "player10", "steam_id": "76561198000000010", "role": "player"}
                ],
                "status": "active"
            },
            {
                "name": f"TEST_Team_Gamma_{int(time.time())}",
                "tag": "GAMM",
                "players": [
                    {"nickname": "player11", "steam_id": "76561198000000011", "role": "player"},
                    {"nickname": "player12", "steam_id": "76561198000000012", "role": "player"}
                ],
                "status": "active"
            },
            {
                "name": f"TEST_Team_Delta_{int(time.time())}",
                "tag": "DELT",
                "players": [],
                "status": "active"
            },
            {
                "name": f"TEST_Team_Echo_{int(time.time())}",
                "tag": "ECHO",
                "players": [],
                "status": "active"
            }
        ]
        
        all_success = True
        for team_data in teams:
            success, data = self.test(f"Create Team {team_data['tag']}", "POST", 
                                     f"tournaments/{self.tournament_id}/teams", 200, team_data)
            if success and data.get("id"):
                self.team_ids.append(data["id"])
            all_success = all_success and success
        
        self.log(f"Created {len(self.team_ids)} teams", "INFO")
        return all_success
    
    def test_list_teams(self):
        """Test listing teams"""
        if not self.tournament_id:
            self.log("No tournament ID available", "SKIP")
            return False
        success, data = self.test("List Teams", "GET", f"tournaments/{self.tournament_id}/teams", 200)
        return success
    
    def test_import_teams(self):
        """Test team import via paste"""
        if not self.tournament_id:
            self.log("No tournament ID available", "SKIP")
            return False
        
        import_text = f"""TEST_Team_Import_{int(time.time())};ImportPlayer1;76561198000000021;captain
TEST_Team_Import_{int(time.time())};ImportPlayer2;76561198000000022;player
TEST_Team_Import_{int(time.time())};ImportPlayer3;76561198000000023;player"""
        
        success, data = self.test("Import Teams", "POST", 
                                 f"tournaments/{self.tournament_id}/teams/import", 
                                 200, {"text": import_text})
        return success
    
    def test_start_tournament(self):
        """Test starting tournament (generating bracket)"""
        if not self.tournament_id:
            self.log("No tournament ID available", "SKIP")
            return False
        
        success, data = self.test("Start Tournament", "POST", 
                                 f"tournaments/{self.tournament_id}/start", 
                                 200, {"randomize": False})
        return success
    
    def test_list_matches(self):
        """Test listing matches"""
        if not self.tournament_id:
            self.log("No tournament ID available", "SKIP")
            return False
        
        success, data = self.test("List Matches", "GET", 
                                 f"tournaments/{self.tournament_id}/matches", 200)
        if success and data and len(data) > 0:
            # Find a ready match
            for match in data:
                if match.get("status") == "ready" and match.get("teams") and len(match["teams"]) == 2:
                    self.match_id = match["id"]
                    self.log(f"Found ready match: {self.match_id}", "INFO")
                    break
        return success
    
    def test_get_match(self):
        """Test getting match details"""
        if not self.match_id:
            self.log("No match ID available", "SKIP")
            return False
        
        success, data = self.test("Get Match", "GET", f"matches/{self.match_id}", 200)
        return success
    
    def test_create_server(self):
        """Test creating a server"""
        server_data = {
            "name": f"TEST_Server_{int(time.time())}",
            "host": "127.0.0.1",
            "port": 27015,
            "password": "testpass",
            "notes": "Test server for automated testing"
        }
        success, data = self.test("Create Server", "POST", "servers", 200, server_data)
        if success and data.get("id"):
            self.server_id = data["id"]
            self.log(f"Server ID: {self.server_id}", "INFO")
        return success
    
    def test_list_servers(self):
        """Test listing servers"""
        success, data = self.test("List Servers", "GET", "servers", 200)
        # If we don't have a server_id yet, try to get one from the list
        if success and data and not self.server_id:
            for server in data:
                if server.get("host") == "127.0.0.1" and server.get("port") == 27015:
                    self.server_id = server["id"]
                    self.log(f"Found existing server: {self.server_id}", "INFO")
                    break
        return success
    
    def test_server_rcon(self):
        """Test RCON command"""
        if not self.server_id:
            self.log("No server ID available", "SKIP")
            return False
        
        success, data = self.test("Server RCON", "POST", 
                                 f"servers/{self.server_id}/rcon", 
                                 200, {"command": "status"})
        return success
    
    def test_server_action(self):
        """Test server quick action"""
        if not self.server_id:
            self.log("No server ID available", "SKIP")
            return False
        
        success, data = self.test("Server Action (kick bots)", "POST", 
                                 f"servers/{self.server_id}/action", 
                                 200, {"action": "kick_bots"})
        return success
    
    def test_list_presets(self):
        """Test listing presets"""
        success, data = self.test("List Presets", "GET", "presets", 200)
        if success and data and len(data) > 0:
            self.preset_id = data[0]["id"]
            self.log(f"Found preset: {self.preset_id}", "INFO")
        return success
    
    def test_create_preset(self):
        """Test creating a preset"""
        preset_data = {
            "name": f"TEST_Preset_{int(time.time())}",
            "description": "Test preset for automated testing",
            "commands": "mp_warmup_start\nbot_kick\nsay Test preset"
        }
        success, data = self.test("Create Preset", "POST", "presets", 200, preset_data)
        if success and data.get("id"):
            self.preset_id = data["id"]
        return success
    
    def test_veto_start(self):
        """Test starting veto"""
        if not self.match_id:
            self.log("No match ID available", "SKIP")
            return False
        
        success, data = self.test("Start Veto", "POST", 
                                 f"matches/{self.match_id}/veto/start", 
                                 200, {"first": "coin"})
        return success
    
    def test_veto_action(self):
        """Test veto action (ban)"""
        if not self.match_id:
            self.log("No match ID available", "SKIP")
            return False
        
        # Get match to see current veto state
        _, match_data = self.test("Get Match for Veto", "GET", f"matches/{self.match_id}", 200)
        if not match_data.get("veto"):
            self.log("Veto not started", "SKIP")
            return False
        
        veto = match_data["veto"]
        current = veto.get("current")
        if not current:
            self.log("No current veto step", "SKIP")
            return False
        
        team = current.get("team")
        remaining = veto.get("remaining", [])
        if not remaining:
            self.log("No remaining maps", "SKIP")
            return False
        
        map_to_ban = remaining[0]
        success, data = self.test("Veto Action (ban)", "POST", 
                                 f"matches/{self.match_id}/veto/action", 
                                 200, {"team": team, "map": map_to_ban})
        return success
    
    def test_match_result(self):
        """Test setting match result"""
        if not self.match_id:
            self.log("No match ID available", "SKIP")
            return False
        
        # First reset veto if needed
        self.test("Reset Veto", "POST", f"matches/{self.match_id}/veto/reset", 200)
        
        result_data = {
            "maps": [
                {"map": "de_mirage", "score_a": 16, "score_b": 10},
                {"map": "de_dust2", "score_a": 13, "score_b": 16},
                {"map": "de_inferno", "score_a": 16, "score_b": 14}
            ],
            "kind": "normal",
            "dry_run": True
        }
        success, data = self.test("Set Match Result (dry run)", "POST", 
                                 f"matches/{self.match_id}/result", 
                                 200, result_data)
        return success
    
    def test_match_progress_save(self):
        """Test saving in-progress match score (bug fix feature)"""
        if not self.match_id:
            self.log("No match ID available", "SKIP")
            return False
        
        # First, set match to BO3
        self.test("Set Match to BO3", "PATCH", f"matches/{self.match_id}", 200, {"best_of": 3})
        
        # Reset match first
        self.test("Reset Match for Progress Test", "POST", f"matches/{self.match_id}/reset", 200, {})
        
        # Test 1: Save partial score (1:0 in BO3) - should succeed
        progress_data = {
            "maps": [
                {"map": "de_train", "score_a": 13, "score_b": 6},
                {"map": "de_inferno", "score_a": None, "score_b": None},
                {"map": "de_mirage", "score_a": None, "score_b": None}
            ]
        }
        success1, data1 = self.test("Save Progress (1:0 in BO3)", "POST", 
                                   f"matches/{self.match_id}/progress", 
                                   200, progress_data)
        
        # Test 2: Reject decided series (2:0 in BO3) - should return 400
        decided_data = {
            "maps": [
                {"map": "de_train", "score_a": 13, "score_b": 6},
                {"map": "de_inferno", "score_a": 16, "score_b": 10},
                {"map": "de_mirage", "score_a": None, "score_b": None}
            ]
        }
        success2, data2 = self.test("Reject Decided Series", "POST", 
                                   f"matches/{self.match_id}/progress", 
                                   400, decided_data)
        
        # Test 3: Reject draw (13:13) - should return 400
        draw_data = {
            "maps": [
                {"map": "de_train", "score_a": 13, "score_b": 13},
                {"map": "de_inferno", "score_a": None, "score_b": None},
                {"map": "de_mirage", "score_a": None, "score_b": None}
            ]
        }
        success3, data3 = self.test("Reject Draw Score", "POST", 
                                   f"matches/{self.match_id}/progress", 
                                   400, draw_data)
        
        # Test 4: Reject negative scores - should return 400
        negative_data = {
            "maps": [
                {"map": "de_train", "score_a": -1, "score_b": 6},
                {"map": "de_inferno", "score_a": None, "score_b": None},
                {"map": "de_mirage", "score_a": None, "score_b": None}
            ]
        }
        success4, data4 = self.test("Reject Negative Score", "POST", 
                                   f"matches/{self.match_id}/progress", 
                                   400, negative_data)
        
        return success1 and success2 and success3 and success4
    
    def test_match_progress_with_result(self):
        """Test that progress endpoint rejects matches with existing results"""
        if not self.match_id:
            self.log("No match ID available", "SKIP")
            return False
        
        # Reset match first
        self.test("Reset Match", "POST", f"matches/{self.match_id}/reset", 200, {})
        
        # Set a result first
        result_data = {
            "maps": [
                {"map": "de_mirage", "score_a": 16, "score_b": 10},
                {"map": "de_dust2", "score_a": 13, "score_b": 16},
                {"map": "de_inferno", "score_a": 16, "score_b": 14}
            ],
            "kind": "normal"
        }
        self.test("Set Match Result", "POST", f"matches/{self.match_id}/result", 200, result_data)
        
        # Try to save progress - should fail with 400
        progress_data = {
            "maps": [
                {"map": "de_train", "score_a": 13, "score_b": 6},
                {"map": "de_inferno", "score_a": None, "score_b": None},
                {"map": "de_mirage", "score_a": None, "score_b": None}
            ]
        }
        success, data = self.test("Reject Progress on Finished Match", "POST", 
                                 f"matches/{self.match_id}/progress", 
                                 400, progress_data)
        return success
    
    def test_audit_log(self):
        """Test audit log"""
        if not self.tournament_id:
            self.log("No tournament ID available", "SKIP")
            return False
        
        success, data = self.test("Get Audit Log", "GET", 
                                 f"tournaments/{self.tournament_id}/audit", 200)
        return success
    
    def test_export_tournament(self):
        """Test tournament export"""
        if not self.tournament_id:
            self.log("No tournament ID available", "SKIP")
            return False
        
        success, data = self.test("Export Tournament", "GET", 
                                 f"tournaments/{self.tournament_id}/export", 200)
        return success
    
    def test_matchzy_config(self):
        """Test MatchZy config endpoint"""
        if not self.match_id:
            self.log("No match ID available", "SKIP")
            return False
        
        # Get match to get webhook key
        _, match_data = self.test("Get Match for MatchZy", "GET", f"matches/{self.match_id}", 200)
        webhook_key = match_data.get("webhook_key")
        if not webhook_key:
            self.log("No webhook key", "SKIP")
            return False
        
        success, data = self.test("MatchZy Config", "GET", 
                                 f"matchzy/config/{self.match_id}", 
                                 200, params={"key": webhook_key})
        return success
    
    def cleanup(self):
        """Clean up test data"""
        self.log("Cleaning up test data...", "INFO")
        
        # Delete test teams
        for team_id in self.team_ids:
            self.test(f"Delete Team {team_id[:8]}", "DELETE", f"teams/{team_id}", 200)
        
        # Delete test server
        if self.server_id:
            self.test(f"Delete Server", "DELETE", f"servers/{self.server_id}", 200)
        
        # Delete test preset
        if self.preset_id:
            # Check if it's not a builtin preset
            _, preset_data = self.test("Get Preset", "GET", f"presets", 200)
            if preset_data:
                for preset in preset_data:
                    if preset.get("id") == self.preset_id and not preset.get("builtin"):
                        self.test(f"Delete Preset", "DELETE", f"presets/{self.preset_id}", 200)
        
        # Delete test tournament
        if self.tournament_id:
            self.test(f"Delete Tournament", "DELETE", f"tournaments/{self.tournament_id}", 200)
    
    def run_all_tests(self):
        """Run all tests in sequence"""
        self.log("=" * 60, "INFO")
        self.log("Starting CS2 Tournament Admin Panel Backend Tests", "INFO")
        self.log("=" * 60, "INFO")
        
        try:
            # Basic health check
            self.test_health()
            
            # Tournament tests
            self.test_list_tournaments()
            self.test_create_tournament()
            self.test_get_tournament()
            
            # Team tests
            self.test_create_teams()
            self.test_list_teams()
            self.test_import_teams()
            
            # Start tournament
            self.test_start_tournament()
            
            # Match tests
            self.test_list_matches()
            self.test_get_match()
            
            # Server tests
            self.test_list_servers()
            if not self.server_id:
                self.test_create_server()
            self.test_server_rcon()
            self.test_server_action()
            
            # Preset tests
            self.test_list_presets()
            self.test_create_preset()
            
            # Veto tests
            self.test_veto_start()
            self.test_veto_action()
            
            # Match result tests
            self.test_match_result()
            
            # Match progress tests (bug fix feature)
            self.test_match_progress_save()
            self.test_match_progress_with_result()
            
            # Audit and export
            self.test_audit_log()
            self.test_export_tournament()
            
            # MatchZy integration
            self.test_matchzy_config()
            
        finally:
            # Cleanup
            self.cleanup()
        
        # Print summary
        self.log("=" * 60, "INFO")
        self.log(f"Tests completed: {self.tests_passed}/{self.tests_run} passed", "INFO")
        success_rate = (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0
        self.log(f"Success rate: {success_rate:.1f}%", "INFO")
        self.log("=" * 60, "INFO")
        
        return 0 if self.tests_passed == self.tests_run else 1

def main():
    tester = CS2TournamentTester()
    return tester.run_all_tests()

if __name__ == "__main__":
    sys.exit(main())
