// hexchaos: the game - puzzle challenges to unlock free roam
// corrupt files, hit targets, learn hex editing the chaotic way

use eframe::egui;
use std::path::PathBuf;
use std::process::Command;

fn main() -> eframe::Result {
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_inner_size([1100.0, 750.0])
            .with_min_inner_size([900.0, 600.0])
            .with_title("hexchaos"),
        ..Default::default()
    };
    eframe::run_native(
        "hexchaos",
        options,
        Box::new(|cc| Ok(Box::new(Game::new(cc)))),
    )
}

// ═══════════════════════════════════════════════════════════════
// Puzzle definitions
// ═══════════════════════════════════════════════════════════════

#[derive(Clone)]
struct Puzzle {
    id: usize,
    title: String,
    description: String,
    tutorial: Vec<String>,
    file_data: Vec<u8>,
    file_name: String,
    goal: Goal,
    max_attempts: usize,
    difficulty: u8, // 1-5
}

#[derive(Clone)]
enum Goal {
    // Corrupt exactly N bytes anywhere
    CorruptExactly(usize),
    // Corrupt specific bytes (by offset)
    CorruptOffsets(Vec<usize>),
    // Corrupt all bytes in a range
    CorruptRange(usize, usize),
    // Restore: file comes pre-corrupted, fix all bytes
    RestoreAll,
    // Restore specific bytes
    RestoreOffsets(Vec<usize>),
    // Change magic bytes to match a target
    ChangeMagic(Vec<u8>),
    // Don't touch certain protected offsets
    CorruptExcept(usize, Vec<usize>),
}

// ═══════════════════════════════════════════════════════════════
// Game state
// ═══════════════════════════════════════════════════════════════

#[derive(Clone, PartialEq)]
enum Screen {
    Menu,
    Tutorial,
    PuzzleSelect,
    PuzzlePlaying,
    PuzzleComplete,
    PuzzleFailed,
    FreeRoam,
}

struct Game {
    screen: Screen,
    puzzles: Vec<Puzzle>,
    completed: Vec<bool>,
    stars: Vec<u8>, // 0-3 stars per puzzle
    current_puzzle: usize,
    attempts_left: usize,
    attempts_used: usize,
    
    // Current puzzle state
    original: Vec<u8>,
    corrupted: Vec<u8>,
    selected_byte: Option<usize>,
    scroll_offset: usize,
    status: String,
    
    // Free roam
    free_file_path: Option<PathBuf>,
    free_file_name: String,
    free_original: Vec<u8>,
    free_corrupted: Vec<u8>,
    free_selected: Option<usize>,
    free_scroll: usize,
    free_corrupt_count: usize,
    free_status: String,
    free_output: String,
    
    // Tutorial
    tutorial_step: usize,
    tutorial_text: Vec<String>,
}

impl Game {
    fn new(_cc: &eframe::CreationContext) -> Self {
        let puzzles = build_puzzles();
        let completed = vec![false; puzzles.len()];
        let stars = vec![0u8; puzzles.len()];
        
        Self {
            screen: Screen::Menu,
            puzzles,
            completed,
            stars,
            current_puzzle: 0,
            attempts_left: 0,
            attempts_used: 0,
            original: Vec::new(),
            corrupted: Vec::new(),
            selected_byte: None,
            scroll_offset: 0,
            status: String::new(),
            free_file_path: None,
            free_file_name: String::new(),
            free_original: Vec::new(),
            free_corrupted: Vec::new(),
            free_selected: None,
            free_scroll: 0,
            free_corrupt_count: 10,
            free_status: "open a file".into(),
            free_output: String::new(),
            tutorial_step: 0,
            tutorial_text: vec![
                "welcome to hexchaos".into(),
                "files are made of bytes: 00 to FF".into(),
                "each byte is 2 hex digits: 0x48 = 'H'".into(),
                "the left column shows the offset (position)".into(),
                "the middle shows hex values".into(),
                "the right shows ASCII interpretation".into(),
                "your goal: corrupt specific bytes to solve puzzles".into(),
                "double-click a byte to randomize it".into(),
                "click a byte to see original vs corrupted".into(),
                "you have LIMITED attempts - use them wisely".into(),
                "complete all puzzles to unlock FREE ROAM".into(),
                "good luck, chaos agent".into(),
            ],
        }
    }

    fn start_puzzle(&mut self, id: usize) {
        if id >= self.puzzles.len() { return; }
        
        let puzzle = &self.puzzles[id];
        self.current_puzzle = id;
        self.original = puzzle.file_data.clone();
        self.corrupted = puzzle.file_data.clone();
        self.attempts_left = puzzle.max_attempts;
        self.attempts_used = 0;
        self.selected_byte = None;
        self.scroll_offset = 0;
        self.status = format!("puzzle: {}", puzzle.title);
        self.screen = Screen::PuzzlePlaying;
    }

    fn check_puzzle_goal(&self) -> bool {
        let puzzle = &self.puzzles[self.current_puzzle];
        
        match &puzzle.goal {
            Goal::CorruptExactly(n) => {
                let diff = self.original.iter().zip(&self.corrupted).filter(|(a, b)| a != b).count();
                diff == *n
            }
            Goal::CorruptOffsets(offsets) => {
                // All target bytes must be changed, all others must be same
                for i in 0..self.original.len().min(self.corrupted.len()) {
                    let should_change = offsets.contains(&i);
                    let did_change = self.original[i] != self.corrupted[i];
                    if should_change != did_change {
                        return false;
                    }
                }
                true
            }
            Goal::CorruptRange(start, end) => {
                for i in 0..self.original.len().min(self.corrupted.len()) {
                    let should_change = i >= *start && i < *end;
                    let did_change = self.original[i] != self.corrupted[i];
                    if should_change != did_change {
                        return false;
                    }
                }
                true
            }
            Goal::RestoreAll => {
                self.original.iter().zip(&self.corrupted).all(|(a, b)| a == b)
            }
            Goal::RestoreOffsets(offsets) => {
                for i in 0..self.original.len().min(self.corrupted.len()) {
                    let should_restore = offsets.contains(&i);
                    let is_restored = self.original[i] == self.corrupted[i];
                    if should_restore && !is_restored {
                        return false;
                    }
                    if !should_restore && is_restored && self.original[i] != 0 {
                        // Non-target bytes should stay corrupted (if they were corrupted in puzzle setup)
                        // For simplicity, just check targets are restored
                    }
                }
                true
            }
            Goal::ChangeMagic(target) => {
                self.corrupted[..target.len()] == target[..]
            }
            Goal::CorruptExcept(_, protected) => {
                let diff: Vec<usize> = (0..self.original.len().min(self.corrupted.len()))
                    .filter(|&i| self.original[i] != self.corrupted[i])
                    .collect();
                // All changed bytes should NOT be in protected list
                diff.iter().all(|&i| !protected.contains(&i))
            }
        }
    }

    fn get_diff_offsets(&self) -> Vec<usize> {
        (0..self.original.len().min(self.corrupted.len()))
            .filter(|&i| self.original[i] != self.corrupted[i])
            .collect()
    }

    fn submit_puzzle(&mut self) {
        if self.check_puzzle_goal() {
            // Success!
            let puzzle = &self.puzzles[self.current_puzzle];
            let stars = if self.attempts_used == 0 { 3 } 
                       else if self.attempts_used <= puzzle.max_attempts / 3 { 2 } 
                       else { 1 };
            
            self.completed[self.current_puzzle] = true;
            self.stars[self.current_puzzle] = self.stars[self.current_puzzle].max(stars);
            self.status = format!("SOLVED! {} stars", "★".repeat(stars as usize));
            self.screen = Screen::PuzzleComplete;
        } else {
            self.attempts_left = self.attempts_left.saturating_sub(1);
            self.attempts_used += 1;
            
            if self.attempts_left == 0 {
                self.status = "OUT OF ATTEMPTS!".into();
                self.screen = Screen::PuzzleFailed;
            } else {
                // Give hint about what's wrong
                let diff = self.get_diff_offsets();
                self.status = format!("wrong! {} bytes differ, {} attempts left", diff.len(), self.attempts_left);
            }
        }
    }
}

// ═══════════════════════════════════════════════════════════════
// Puzzle builder
// ═══════════════════════════════════════════════════════════════

fn build_puzzles() -> Vec<Puzzle> {
    let mut puzzles = Vec::new();

    // Puzzle 1: Corrupt exactly 3 bytes
    puzzles.push(Puzzle {
        id: 0,
        title: "First Corruption".into(),
        description: "Corrupt exactly 3 bytes anywhere in the file".into(),
        tutorial: vec![
            "double-click any 3 bytes to randomize them".into(),
            "then hit SUBMIT".into(),
        ],
        file_data: create_sample_data("hello world, this is a test file for chaos!!".as_bytes()),
        file_name: "hello.txt".into(),
        goal: Goal::CorruptExactly(3),
        max_attempts: 5,
        difficulty: 1,
    });

    // Puzzle 2: Corrupt specific offsets
    puzzles.push(Puzzle {
        id: 1,
        title: "Surgical Strike".into(),
        description: "Corrupt ONLY bytes at offsets 0, 5, and 10".into(),
        tutorial: vec![
            "offsets are shown in the left column".into(),
            "double-click bytes at position 00000000, 00000005, 0000000A".into(),
            "don't touch any other bytes!".into(),
        ],
        file_data: create_sample_data("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789".as_bytes()),
        file_name: "alphabet.bin".into(),
        goal: Goal::CorruptOffsets(vec![0, 5, 10]),
        max_attempts: 5,
        difficulty: 2,
    });

    // Puzzle 3: Corrupt a range
    puzzles.push(Puzzle {
        id: 2,
        title: "Zone Destroyer".into(),
        description: "Corrupt ALL bytes from offset 8 to 16 (exclusive)".into(),
        tutorial: vec![
            "you need to corrupt bytes 8,9,10,11,12,13,14,15".into(),
            "leave everything else alone".into(),
        ],
        file_data: create_sample_data("0123456789ABCDEFGHIJ".as_bytes()),
        file_name: "range.bin".into(),
        goal: Goal::CorruptRange(8, 16),
        max_attempts: 5,
        difficulty: 2,
    });

    // Puzzle 4: Restore corrupted bytes
    let mut pre_corrupted = create_sample_data("the quick brown fox jumps over".as_bytes());
    pre_corrupted[3] ^= 0xFF;
    pre_corrupted[10] ^= 0xFF;
    pre_corrupted[20] ^= 0xFF;
    
    puzzles.push(Puzzle {
        id: 3,
        title: "Forensics".into(),
        description: "3 bytes are corrupted! Find and restore them all".into(),
        tutorial: vec![
            "click bytes to compare original vs corrupted".into(),
            "changed bytes show in orange".into(),
            "double-click a changed byte to restore it".into(),
        ],
        file_data: pre_corrupted,
        file_name: "evidence.bin".into(),
        goal: Goal::RestoreAll,
        max_attempts: 5,
        difficulty: 3,
    });

    // Puzzle 5: Change magic bytes
    puzzles.push(Puzzle {
        id: 4,
        title: "Impersonator".into(),
        description: "Change the first 4 bytes to 'MZ\\x90\\x00' (make it look like an EXE)".into(),
        tutorial: vec![
            "the first 4 bytes are the magic number".into(),
            "double-click each one and set it to the target".into(),
            "M=4D, Z=5A, 90=90, 00=00".into(),
        ],
        file_data: b"PK\x03\x04rest of the file data goes here for testing purposes".to_vec(),
        file_name: "disguise.dat".into(),
        goal: Goal::ChangeMagic(vec![0x4D, 0x5A, 0x90, 0x00]),
        max_attempts: 8,
        difficulty: 3,
    });

    // Puzzle 6: Corrupt except protected bytes
    puzzles.push(Puzzle {
        id: 5,
        title: "Minefield".into(),
        description: "Corrupt at least 5 bytes, but DON'T touch offsets 0, 4, 8".into(),
        tutorial: vec![
            "offsets 0, 4, and 8 are PROTECTED".into(),
            "corrupt any other 5+ bytes".into(),
        ],
        file_data: create_sample_data("PROTECT THESE BYTES: xxx KEEP SAFE".as_bytes()),
        file_name: "minefield.bin".into(),
        goal: Goal::CorruptExcept(5, vec![0, 4, 8]),
        max_attempts: 5,
        difficulty: 4,
    });

    // Puzzle 7: Restore specific bytes
    let mut pre_corrupted2 = create_sample_data("FIX ONLY THE DAMAGED PARTS OF THIS".as_bytes());
    for &i in &[2, 7, 15, 22] {
        if i < pre_corrupted2.len() {
            pre_corrupted2[i] ^= 0xAA;
        }
    }
    
    puzzles.push(Puzzle {
        id: 6,
        title: "Precision Repair".into(),
        description: "Restore ONLY offsets 2, 7, 15, 22 - leave other changes alone".into(),
        tutorial: vec![
            "some bytes are corrupted, but only fix the specified offsets".into(),
            "click each target offset and double-click to restore".into(),
        ],
        file_data: pre_corrupted2,
        file_name: "repair.bin".into(),
        goal: Goal::RestoreOffsets(vec![2, 7, 15, 22]),
        max_attempts: 5,
        difficulty: 4,
    });

    // Puzzle 8: Final challenge - corrupt exactly 8 bytes
    puzzles.push(Puzzle {
        id: 7,
        title: "Chaos Master".into(),
        description: "Corrupt exactly 8 bytes. No more, no less.".into(),
        tutorial: vec![
            "the final puzzle".into(),
            "8 bytes. precise corruption. you got this".into(),
        ],
        file_data: create_sample_data("FINAL TEST: can you corrupt exactly 8 bytes???".as_bytes()),
        file_name: "final.bin".into(),
        goal: Goal::CorruptExactly(8),
        max_attempts: 4,
        difficulty: 5,
    });

    puzzles
}

fn create_sample_data(text: &[u8]) -> Vec<u8> {
    // Pad to at least 64 bytes with pattern
    let mut data = text.to_vec();
    while data.len() < 64 {
        data.push((data.len() % 256) as u8);
    }
    data
}

// ═══════════════════════════════════════════════════════════════
// UI
// ═══════════════════════════════════════════════════════════════

impl eframe::App for Game {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        let mut style = (*ctx.style()).clone();
        style.visuals = egui::Visuals::dark();
        style.visuals.panel_fill = egui::Color32::from_rgb(18, 18, 24);
        style.visuals.window_fill = egui::Color32::from_rgb(18, 18, 24);
        style.visuals.extreme_bg_color = egui::Color32::from_rgb(12, 12, 16);
        style.visuals.faint_bg_color = egui::Color32::from_rgb(24, 24, 32);
        style.visuals.selection.bg_fill = egui::Color32::from_rgb(200, 80, 80);
        style.text_styles.insert(
            egui::TextStyle::Monospace,
            egui::FontId::monospace(13.0),
        );
        ctx.set_style(style);

        match self.screen.clone() {
            Screen::Menu => self.ui_menu(ctx),
            Screen::Tutorial => self.ui_tutorial(ctx),
            Screen::PuzzleSelect => self.ui_puzzle_select(ctx),
            Screen::PuzzlePlaying => self.ui_puzzle_playing(ctx),
            Screen::PuzzleComplete => self.ui_puzzle_complete(ctx),
            Screen::PuzzleFailed => self.ui_puzzle_failed(ctx),
            Screen::FreeRoam => self.ui_free_roam(ctx),
        }
    }
}

impl Game {
    fn ui_menu(&mut self, ctx: &egui::Context) {
        egui::CentralPanel::default().show(ctx, |ui| {
            ui.add_space(80.0);
            ui.vertical_centered(|ui| {
                ui.label(
                    egui::RichText::new("H E X C H A O S")
                        .monospace()
                        .size(48.0)
                        .color(egui::Color32::from_rgb(255, 100, 80)),
                );
                ui.label(
                    egui::RichText::new("corrupt files. solve puzzles. embrace chaos.")
                        .monospace()
                        .italics()
                        .color(egui::Color32::from_rgb(120, 120, 160)),
                );
                
                ui.add_space(40.0);
                
                let all_done = self.completed.iter().all(|&c| c);
                
                if ui.button(
                    egui::RichText::new("[ START TUTORIAL ]").monospace().size(20.0)
                ).clicked() {
                    self.tutorial_step = 0;
                    self.screen = Screen::Tutorial;
                }
                
                ui.add_space(10.0);
                
                if ui.button(
                    egui::RichText::new("[ PUZZLE SELECT ]").monospace().size(20.0)
                ).clicked() {
                    self.screen = Screen::PuzzleSelect;
                }
                
                ui.add_space(10.0);
                
                if all_done {
                    if ui.button(
                        egui::RichText::new("[ FREE ROAM - UNLOCKED ]")
                            .monospace().size(20.0)
                            .color(egui::Color32::from_rgb(120, 255, 120))
                    ).clicked() {
                        self.screen = Screen::FreeRoam;
                    }
                } else {
                    let done = self.completed.iter().filter(|&&c| c).count();
                    ui.label(
                        egui::RichText::new(format!(
                            "free roam locked - {}/{} puzzles complete",
                            done, self.puzzles.len()
                        ))
                        .monospace()
                        .color(egui::Color32::DARK_GRAY),
                    );
                }
            });
        });
    }

    fn ui_tutorial(&mut self, ctx: &egui::Context) {
        egui::CentralPanel::default().show(ctx, |ui| {
            ui.add_space(40.0);
            ui.vertical_centered(|ui| {
                ui.label(
                    egui::RichText::new("TUTORIAL")
                        .monospace()
                        .size(32.0)
                        .color(egui::Color32::from_rgb(120, 200, 255)),
                );
                ui.add_space(20.0);
                
                if self.tutorial_step < self.tutorial_text.len() {
                    ui.label(
                        egui::RichText::new(&self.tutorial_text[self.tutorial_step])
                            .monospace()
                            .size(18.0)
                            .color(egui::Color32::from_rgb(200, 200, 200)),
                    );
                    ui.add_space(20.0);
                    
                    ui.label(
                        egui::RichText::new(format!(
                            "step {} / {}",
                            self.tutorial_step + 1,
                            self.tutorial_text.len()
                        ))
                        .monospace()
                        .small()
                        .color(egui::Color32::DARK_GRAY),
                    );
                    ui.add_space(20.0);
                    
                    ui.horizontal(|ui| {
                        if self.tutorial_step > 0 && ui.button("[ back ]").clicked() {
                            self.tutorial_step -= 1;
                        }
                        
                        if ui.button(
                            egui::RichText::new(if self.tutorial_step == self.tutorial_text.len() - 1 { "[ done ]" } else { "[ next ]" })
                                .monospace()
                        ).clicked() {
                            if self.tutorial_step == self.tutorial_text.len() - 1 {
                                self.screen = Screen::Menu;
                            } else {
                                self.tutorial_step += 1;
                            }
                        }
                    });
                }
            });
        });
    }

    fn ui_puzzle_select(&mut self, ctx: &egui::Context) {
        egui::TopBottomPanel::top("back").show(ctx, |ui| {
            if ui.button("[ back to menu ]").clicked() {
                self.screen = Screen::Menu;
            }
        });

        egui::CentralPanel::default().show(ctx, |ui| {
            ui.add_space(20.0);
            ui.vertical_centered(|ui| {
                ui.label(
                    egui::RichText::new("PUZZLE SELECT")
                        .monospace()
                        .size(28.0)
                        .color(egui::Color32::from_rgb(255, 100, 80)),
                );
                ui.add_space(20.0);
            });

            let puzzle_data: Vec<(String, bool, u8, u8)> = self.puzzles.iter().enumerate()
                .map(|(i, p)| (p.title.clone(), self.completed[i], self.stars[i], p.difficulty))
                .collect();
            
            egui::Grid::new("puzzles")
                .num_columns(4)
                .spacing([20.0, 12.0])
                .show(ui, |ui| {
                    for (i, (title, done, stars, difficulty)) in puzzle_data.iter().enumerate() {
                        let done = self.completed[i];
                        let stars = self.stars[i];
                        
                        ui.vertical(|ui| {
                            let (color, label) = if done {
                                (egui::Color32::from_rgb(120, 255, 120), format!("P{}", i + 1))
                            } else {
                                (egui::Color32::from_rgb(200, 200, 200), format!("P{}", i + 1))
                            };
                            
                            let btn = ui.add(
                                egui::Label::new(
                                    egui::RichText::new(&label)
                                        .monospace()
                                        .size(24.0)
                                        .color(color),
                                )
                                .sense(egui::Sense::click()),
                            );
                            
                            if btn.clicked() {
                                self.start_puzzle(i);
                            }
                            
                            // Stars
                            let star_text: String = (0..3)
                                .map(|s| if s < stars { "★" } else { "☆" })
                                .collect();
                            ui.label(
                                egui::RichText::new(star_text)
                                    .color(egui::Color32::from_rgb(255, 200, 50))
                                    .size(16.0),
                            );
                            
                            // Difficulty
                            ui.label(
                                egui::RichText::new("●".repeat(*difficulty as usize))
                                    .color(egui::Color32::from_rgb(100, 100, 140))
                                    .size(10.0),
                            );
                        });
                        
                        if (i + 1) % 4 == 0 {
                            ui.end_row();
                        }
                    }
                });
        });
    }

    fn ui_puzzle_playing(&mut self, ctx: &egui::Context) {
        let puzzle = self.puzzles[self.current_puzzle].clone();
        
        // Top panel - puzzle info
        egui::TopBottomPanel::top("puzzle_info").show(ctx, |ui| {
            ui.horizontal(|ui| {
                if ui.button("[ quit ]").clicked() {
                    self.screen = Screen::PuzzleSelect;
                }
                
                ui.separator();
                ui.label(
                    egui::RichText::new(&puzzle.title)
                        .monospace()
                        .size(18.0)
                        .color(egui::Color32::from_rgb(255, 100, 80)),
                );
                
                ui.separator();
                ui.label(
                    egui::RichText::new(&puzzle.description)
                        .monospace()
                        .color(egui::Color32::from_rgb(180, 180, 200)),
                );
                
                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    ui.label(
                        egui::RichText::new(format!("attempts: {}", self.attempts_left))
                            .monospace()
                            .color(if self.attempts_left <= 1 {
                                egui::Color32::from_rgb(255, 80, 80)
                            } else {
                                egui::Color32::from_rgb(200, 200, 200)
                            }),
                    );
                });
            });
            
            // Tutorial hints
            if !puzzle.tutorial.is_empty() {
                ui.horizontal(|ui| {
                    ui.label(
                        egui::RichText::new("hint: ")
                            .monospace()
                            .small()
                            .color(egui::Color32::from_rgb(100, 100, 140)),
                    );
                    ui.label(
                        egui::RichText::new(puzzle.tutorial.join(" | "))
                            .monospace()
                            .small()
                            .color(egui::Color32::from_rgb(140, 140, 180)),
                    );
                });
            }
        });

        // Bottom panel - actions
        egui::TopBottomPanel::bottom("actions").show(ctx, |ui| {
            ui.horizontal(|ui| {
                ui.label(
                    egui::RichText::new(&self.status)
                        .monospace()
                        .color(egui::Color32::from_rgb(120, 200, 120)),
                );
                
                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    if ui.button(
                        egui::RichText::new("[ SUBMIT ]").monospace().size(16.0)
                    ).clicked() {
                        self.submit_puzzle();
                    }
                    
                    if ui.button("[ reset ]").clicked() {
                        self.corrupted = self.original.clone();
                        self.status = "reset".into();
                    }
                });
            });
        });

        // Main hex view
        egui::CentralPanel::default().show(ctx, |ui| {
            // Scroll controls
            ui.horizontal(|ui| {
                if ui.button("<<").clicked() {
                    self.scroll_offset = self.scroll_offset.saturating_sub(0x100);
                }
                if ui.button("<").clicked() {
                    self.scroll_offset = self.scroll_offset.saturating_sub(0x40);
                }
                ui.label(format!("offset 0x{:06X}", self.scroll_offset));
                if ui.button(">").clicked() {
                    self.scroll_offset = (self.scroll_offset + 0x40).min(self.corrupted.len().saturating_sub(1));
                }
                if ui.button(">>").clicked() {
                    self.scroll_offset = (self.scroll_offset + 0x100).min(self.corrupted.len().saturating_sub(1));
                }
                
                // Show diff count
                let diff = self.get_diff_offsets();
                if !diff.is_empty() {
                    ui.separator();
                    ui.label(
                        egui::RichText::new(format!("{} bytes changed", diff.len()))
                            .monospace()
                            .color(egui::Color32::from_rgb(255, 160, 80)),
                    );
                }
            });

            ui.separator();

            // Hex dump
            egui::ScrollArea::vertical().auto_shrink(false).show(ui, |ui| {
                let bytes_per_row = 16;
                let rows = 30;
                let start = self.scroll_offset;

                for row in 0..rows {
                    let row_offset = start + row * bytes_per_row;
                    if row_offset >= self.corrupted.len() { break; }

                    ui.horizontal(|ui| {
                        ui.label(
                            egui::RichText::new(format!("{:08X}", row_offset))
                                .monospace()
                                .color(egui::Color32::from_rgb(80, 80, 120)),
                        );

                        for col in 0..bytes_per_row {
                            let pos = row_offset + col;
                            if pos >= self.corrupted.len() { 
                                ui.add_space(24.0);
                                continue; 
                            }

                            let orig = self.original[pos];
                            let corr = self.corrupted[pos];
                            let changed = orig != corr;
                            let selected = self.selected_byte == Some(pos);

                            let (text, color) = if changed {
                                (format!("{:02X}", corr), egui::Color32::from_rgb(255, 100, 100))
                            } else if selected {
                                (format!("{:02X}", corr), egui::Color32::from_rgb(120, 200, 255))
                            } else {
                                (format!("{:02X}", corr), egui::Color32::from_rgb(160, 160, 160))
                            };

                            let resp = ui.add(
                                egui::Label::new(
                                    egui::RichText::new(&text).monospace().color(color),
                                )
                                .sense(egui::Sense::click()),
                            );

                            if resp.clicked() {
                                self.selected_byte = Some(pos);
                            }
                            
                            if resp.double_clicked() {
                                self.corrupted[pos] = rand_byte();
                                self.selected_byte = Some(pos);
                                self.status = format!("corrupted byte at 0x{:X}", pos);
                            }
                        }

                        ui.add_space(8.0);
                        let ascii: String = (0..bytes_per_row)
                            .map(|col| {
                                let pos = row_offset + col;
                                if pos >= self.corrupted.len() {
                                    ' '
                                } else {
                                    let b = self.corrupted[pos];
                                    if (0x20..=0x7E).contains(&b) { b as char } else { '.' }
                                }
                            })
                            .collect();
                        
                        ui.label(
                            egui::RichText::new(ascii)
                                .monospace()
                                .color(egui::Color32::from_rgb(100, 100, 140)),
                        );
                    });
                }
            });
        });
    }

    fn ui_puzzle_complete(&mut self, ctx: &egui::Context) {
        egui::CentralPanel::default().show(ctx, |ui| {
            ui.add_space(80.0);
            ui.vertical_centered(|ui| {
                ui.label(
                    egui::RichText::new("PUZZLE SOLVED!")
                        .monospace()
                        .size(36.0)
                        .color(egui::Color32::from_rgb(120, 255, 120)),
                );
                
                ui.add_space(20.0);
                
                let stars = self.stars[self.current_puzzle];
                let star_text: String = (0..3)
                    .map(|s| if s < stars { " ★ " } else { " ☆ " })
                    .collect();
                ui.label(
                    egui::RichText::new(star_text)
                        .size(48.0)
                        .color(egui::Color32::from_rgb(255, 200, 50)),
                );
                
                ui.add_space(20.0);
                ui.label(
                    egui::RichText::new(format!(
                        "attempts used: {}",
                        self.attempts_used
                    ))
                    .monospace()
                    .color(egui::Color32::GRAY),
                );
                
                let done = self.completed.iter().filter(|&&c| c).count();
                let all_done = done == self.puzzles.len();
                
                ui.add_space(30.0);
                
                if all_done {
                    ui.label(
                        egui::RichText::new("ALL PUZZLES COMPLETE!")
                            .monospace()
                            .size(24.0)
                            .color(egui::Color32::from_rgb(255, 200, 50)),
                    );
                    ui.add_space(10.0);
                }
                
                ui.horizontal(|ui| {
                    if ui.button("[ next puzzle ]").clicked() {
                        let next = (self.current_puzzle + 1) % self.puzzles.len();
                        if all_done {
                            self.screen = Screen::FreeRoam;
                        } else {
                            // Find next incomplete
                            for i in 0..self.puzzles.len() {
                                let idx = (self.current_puzzle + 1 + i) % self.puzzles.len();
                                if !self.completed[idx] {
                                    self.start_puzzle(idx);
                                    return;
                                }
                            }
                            self.screen = Screen::FreeRoam;
                        }
                    }
                    
                    if ui.button("[ puzzle select ]").clicked() {
                        self.screen = Screen::PuzzleSelect;
                    }
                    
                    if all_done && ui.button(
                        egui::RichText::new("[ FREE ROAM ]")
                            .color(egui::Color32::from_rgb(120, 255, 120))
                    ).clicked() {
                        self.screen = Screen::FreeRoam;
                    }
                });
            });
        });
    }

    fn ui_puzzle_failed(&mut self, ctx: &egui::Context) {
        egui::CentralPanel::default().show(ctx, |ui| {
            ui.add_space(80.0);
            ui.vertical_centered(|ui| {
                ui.label(
                    egui::RichText::new("OUT OF ATTEMPTS")
                        .monospace()
                        .size(36.0)
                        .color(egui::Color32::from_rgb(255, 80, 80)),
                );
                
                ui.add_space(20.0);
                ui.label(
                    egui::RichText::new(&self.puzzles[self.current_puzzle].description)
                        .monospace()
                        .color(egui::Color32::GRAY),
                );
                
                ui.add_space(30.0);
                
                ui.horizontal(|ui| {
                    if ui.button("[ retry ]").clicked() {
                        self.start_puzzle(self.current_puzzle);
                    }
                    if ui.button("[ puzzle select ]").clicked() {
                        self.screen = Screen::PuzzleSelect;
                    }
                });
            });
        });
    }

    fn ui_free_roam(&mut self, ctx: &egui::Context) {
        // Toolbar
        egui::TopBottomPanel::top("free_toolbar").show(ctx, |ui| {
            ui.horizontal(|ui| {
                if ui.button("[ menu ]").clicked() {
                    self.screen = Screen::Menu;
                }
                
                ui.separator();
                ui.label(
                    egui::RichText::new("FREE ROAM")
                        .monospace()
                        .size(16.0)
                        .color(egui::Color32::from_rgb(120, 255, 120)),
                );
                
                if ui.button("[ open file ]").clicked() {
                    if let Some(path) = rfd::FileDialog::new().pick_file() {
                        if let Ok(data) = std::fs::read(&path) {
                            self.free_file_name = path.file_name()
                                .map(|n| n.to_string_lossy().to_string())
                                .unwrap_or_default();
                            self.free_original = data.clone();
                            self.free_corrupted = data;
                            self.free_file_path = Some(path);
                            self.free_selected = None;
                            self.free_scroll = 0;
                            self.free_status = "loaded".into();
                        }
                    }
                }
                
                if !self.free_file_name.is_empty() {
                    ui.separator();
                    ui.label(
                        egui::RichText::new(&self.free_file_name)
                            .monospace()
                            .color(egui::Color32::from_rgb(120, 200, 120)),
                    );
                }
                
                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    ui.label(
                        egui::RichText::new("drop a file anywhere")
                            .monospace()
                            .italics()
                            .color(egui::Color32::DARK_GRAY),
                    );
                });
            });

            if !self.free_original.is_empty() {
                ui.horizontal(|ui| {
                    ui.label("corrupt");
                    ui.add(egui::Slider::new(&mut self.free_corrupt_count, 1..=100).suffix(" bytes"));
                    
                    if ui.button("[ random ]").clicked() {
                        self.free_corrupted = self.free_original.clone();
                        let len = self.free_corrupted.len();
                        let count = self.free_corrupt_count.min(len);
                        for _ in 0..count {
                            let pos = rand_range(len);
                            self.free_corrupted[pos] = rand_byte();
                        }
                        self.free_status = format!("corrupted {} bytes", count);
                    }
                    
                    if ui.button("[ restore ]").clicked() {
                        self.free_corrupted = self.free_original.clone();
                        self.free_status = "restored".into();
                    }
                    
                    if ui.button("[ save ]").clicked() {
                        if let Some(path) = &self.free_file_path {
                            let ext = path.extension().map(|e| e.to_string_lossy().to_string()).unwrap_or_default();
                            let new_name = format!("{}_corrupted.{}", 
                                path.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default(),
                                ext);
                            let new_path = path.parent().map(|p| p.join(&new_name)).unwrap_or_else(|| PathBuf::from(&new_name));
                            if std::fs::write(&new_path, &self.free_corrupted).is_ok() {
                                self.free_status = format!("saved: {}", new_name);
                            }
                        }
                    }
                    
                    if ui.button("[ LAUNCH ]").clicked() {
                        if let Some(path) = &self.free_file_path {
                            let ext = path.extension().map(|e| e.to_string_lossy().to_string()).unwrap_or_default();
                            let new_name = format!("{}_corrupted.{}", 
                                path.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default(),
                                ext);
                            let new_path = path.parent().map(|p| p.join(&new_name)).unwrap_or_else(|| PathBuf::from(&new_name));
                            if std::fs::write(&new_path, &self.free_corrupted).is_ok() {
                                match Command::new(&new_path).output() {
                                    Ok(out) => {
                                        self.free_output = format!(
                                            "exit: {}\nstdout: {}\nstderr: {}",
                                            out.status.code().unwrap_or(-1),
                                            String::from_utf8_lossy(&out.stdout),
                                            String::from_utf8_lossy(&out.stderr),
                                        );
                                    }
                                    Err(e) => {
                                        self.free_output = format!("launch failed: {}", e);
                                    }
                                }
                            }
                        }
                    }
                });
            }
        });

        // Handle dropped files
        ctx.input(|i| {
            if !i.raw.dropped_files.is_empty() {
                if let Some(path) = i.raw.dropped_files[0].path.clone() {
                    if let Ok(data) = std::fs::read(&path) {
                        self.free_file_name = path.file_name()
                            .map(|n| n.to_string_lossy().to_string())
                            .unwrap_or_default();
                        self.free_original = data.clone();
                        self.free_corrupted = data;
                        self.free_file_path = Some(path);
                        self.free_selected = None;
                        self.free_scroll = 0;
                        self.free_status = "loaded".into();
                    }
                }
            }
        });

        // Status bar
        egui::TopBottomPanel::bottom("free_status").show(ctx, |ui| {
            ui.horizontal(|ui| {
                ui.label(
                    egui::RichText::new(&self.free_status)
                        .monospace()
                        .color(egui::Color32::from_rgb(120, 200, 120)),
                );
                if let Some(pos) = self.free_selected {
                    ui.separator();
                    ui.label(
                        egui::RichText::new(format!(
                            "[{}] 0x{:02X} -> 0x{:02X}",
                            pos,
                            self.free_original.get(pos).copied().unwrap_or(0),
                            self.free_corrupted.get(pos).copied().unwrap_or(0),
                        ))
                        .monospace(),
                    );
                }
            });
        });

        // Launch output
        if !self.free_output.is_empty() {
            egui::TopBottomPanel::bottom("free_output")
                .default_height(100.0)
                .resizable(true)
                .show(ctx, |ui| {
                    ui.label(
                        egui::RichText::new("LAUNCH OUTPUT")
                            .monospace()
                            .small()
                            .color(egui::Color32::from_rgb(255, 120, 80)),
                    );
                    egui::ScrollArea::vertical().show(ui, |ui| {
                        ui.add(
                            egui::TextEdit::multiline(&mut self.free_output.as_str())
                                .font(egui::TextStyle::Monospace)
                                .desired_width(f32::INFINITY)
                                .desired_rows(4)
                                .interactive(false),
                        );
                    });
                });
        }

        // Hex view
        egui::CentralPanel::default().show(ctx, |ui| {
            if self.free_corrupted.is_empty() {
                ui.centered_and_justified(|ui| {
                    ui.label(
                        egui::RichText::new("open or drop a file to start corrupting")
                            .monospace()
                            .size(16.0)
                            .color(egui::Color32::DARK_GRAY),
                    );
                });
                return;
            }

            egui::ScrollArea::vertical().auto_shrink(false).show(ui, |ui| {
                let bytes_per_row = 16;
                let rows = 40;
                let start = self.free_scroll;

                for row in 0..rows {
                    let row_offset = start + row * bytes_per_row;
                    if row_offset >= self.free_corrupted.len() { break; }

                    ui.horizontal(|ui| {
                        ui.label(
                            egui::RichText::new(format!("{:08X}", row_offset))
                                .monospace()
                                .color(egui::Color32::from_rgb(80, 80, 120)),
                        );

                        for col in 0..bytes_per_row {
                            let pos = row_offset + col;
                            if pos >= self.free_corrupted.len() { 
                                ui.add_space(24.0);
                                continue; 
                            }

                            let orig = self.free_original[pos];
                            let corr = self.free_corrupted[pos];
                            let changed = orig != corr;
                            let selected = self.free_selected == Some(pos);

                            let (text, color) = if changed {
                                (format!("{:02X}", corr), egui::Color32::from_rgb(255, 100, 100))
                            } else if selected {
                                (format!("{:02X}", corr), egui::Color32::from_rgb(120, 200, 255))
                            } else {
                                (format!("{:02X}", corr), egui::Color32::from_rgb(160, 160, 160))
                            };

                            let resp = ui.add(
                                egui::Label::new(
                                    egui::RichText::new(&text).monospace().color(color),
                                )
                                .sense(egui::Sense::click()),
                            );

                            if resp.clicked() {
                                self.free_selected = Some(pos);
                            }
                            
                            if resp.double_clicked() {
                                self.free_corrupted[pos] = rand_byte();
                                self.free_selected = Some(pos);
                            }
                        }

                        ui.add_space(8.0);
                        let ascii: String = (0..bytes_per_row)
                            .map(|col| {
                                let pos = row_offset + col;
                                if pos >= self.free_corrupted.len() {
                                    ' '
                                } else {
                                    let b = self.free_corrupted[pos];
                                    if (0x20..=0x7E).contains(&b) { b as char } else { '.' }
                                }
                            })
                            .collect();
                        
                        ui.label(
                            egui::RichText::new(ascii)
                                .monospace()
                                .color(egui::Color32::from_rgb(100, 100, 140)),
                        );
                    });
                }
            });
        });
    }
}

fn rand_byte() -> u8 {
    use std::time::{SystemTime, UNIX_EPOCH};
    let nanos = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().subsec_nanos();
    (nanos % 256) as u8
}

fn rand_range(max: usize) -> usize {
    use std::time::{SystemTime, UNIX_EPOCH};
    let nanos = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().subsec_nanos();
    (nanos as usize) % max.max(1)
}
