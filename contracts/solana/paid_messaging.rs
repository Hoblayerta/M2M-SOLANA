use anchor_lang::prelude::*;

declare_id!("Dw8rci5tm5SFKdyqfor9Qka1vKLgfyiYF3jyWyoSkmRq");

#[program]
pub mod paid_access {
    use super::*;

    /// Inicializa la configuración de la plataforma (solo una vez)
    pub fn initialize(ctx: Context<Initialize>, platform_fee_bps: u16) -> Result<()> {
        require!(platform_fee_bps <= 1000, ErrorCode::FeeTooHigh); // Max 10%
        
        let config = &mut ctx.accounts.config;
        config.authority = ctx.accounts.authority.key();
        config.platform_wallet = ctx.accounts.platform_wallet.key();
        config.platform_fee_bps = platform_fee_bps;
        config.total_creators = 0;
        config.total_purchases = 0;
        
        msg!("✅ Platform initialized with {}% fee", platform_fee_bps as f64 / 100.0);
        Ok(())
    }

    /// El creador registra su perfil y establece su precio
    pub fn create_creator_profile(
        ctx: Context<CreateCreatorProfile>,
        price_in_lamports: u64,
        username: String,
    ) -> Result<()> {
        require!(price_in_lamports > 0, ErrorCode::PriceTooLow);
        require!(username.len() <= 32, ErrorCode::UsernameTooLong);
        
        let creator_profile = &mut ctx.accounts.creator_profile;
        let config = &mut ctx.accounts.config;
        
        creator_profile.creator = ctx.accounts.creator.key();
        creator_profile.price = price_in_lamports;
        creator_profile.username = username.clone();
        creator_profile.total_sales = 0;
        creator_profile.total_earned = 0;
        creator_profile.created_at = Clock::get()?.unix_timestamp;
        creator_profile.is_active = true;
        
        config.total_creators += 1;
        
        msg!("✅ Creator profile created: {}", username);
        msg!("Price set to: {} lamports ({} SOL)", price_in_lamports, price_in_lamports as f64 / 1_000_000_000.0);
        
        emit!(CreatorRegistered {
            creator: ctx.accounts.creator.key(),
            username,
            price: price_in_lamports,
            timestamp: creator_profile.created_at,
        });
        
        Ok(())
    }

    /// El creador actualiza su precio
    pub fn update_price(
        ctx: Context<UpdatePrice>,
        new_price: u64,
    ) -> Result<()> {
        require!(new_price > 0, ErrorCode::PriceTooLow);
        
        let creator_profile = &mut ctx.accounts.creator_profile;
        let old_price = creator_profile.price;
        creator_profile.price = new_price;
        
        msg!("✅ Price updated from {} to {} lamports", old_price, new_price);
        
        emit!(PriceUpdated {
            creator: ctx.accounts.creator.key(),
            old_price,
            new_price,
            timestamp: Clock::get()?.unix_timestamp,
        });
        
        Ok(())
    }

    /// Comprar acceso a un creador (usa el precio que el creador estableció)
    pub fn purchase_access(ctx: Context<PurchaseAccess>) -> Result<()> {
        let config = &ctx.accounts.config;
        let creator_profile = &mut ctx.accounts.creator_profile;
        let access_pass = &mut ctx.accounts.access_pass;
        
        require!(creator_profile.is_active, ErrorCode::CreatorInactive);
        
        let price = creator_profile.price;
        let platform_fee = (price * config.platform_fee_bps as u64) / 10000;
        let creator_amount = price - platform_fee;
        
        msg!("💰 Processing payment:");
        msg!("  Total: {} lamports", price);
        msg!("  Platform fee ({}%): {} lamports", config.platform_fee_bps as f64 / 100.0, platform_fee);
        msg!("  Creator receives: {} lamports", creator_amount);
        
        // Transferir fee a la plataforma
        **ctx.accounts.buyer.to_account_info().try_borrow_mut_lamports()? -= platform_fee;
        **ctx.accounts.platform_wallet.to_account_info().try_borrow_mut_lamports()? += platform_fee;
        
        // Transferir al creador
        **ctx.accounts.buyer.to_account_info().try_borrow_mut_lamports()? -= creator_amount;
        **ctx.accounts.creator.to_account_info().try_borrow_mut_lamports()? += creator_amount;
        
        // Crear el pase de acceso
        access_pass.buyer = ctx.accounts.buyer.key();
        access_pass.creator = ctx.accounts.creator.key();
        access_pass.price_paid = price;
        access_pass.purchased_at = Clock::get()?.unix_timestamp;
        access_pass.is_active = true;
        
        // Actualizar estadísticas del creador
        creator_profile.total_sales += 1;
        creator_profile.total_earned += creator_amount;
        
        // Actualizar estadísticas globales
        let config = &mut ctx.accounts.config;
        config.total_purchases += 1;
        
        emit!(AccessPurchased {
            buyer: ctx.accounts.buyer.key(),
            creator: ctx.accounts.creator.key(),
            price_paid: price,
            platform_fee,
            creator_received: creator_amount,
            timestamp: access_pass.purchased_at,
        });
        
        msg!("✅ Access purchased successfully!");
        
        Ok(())
    }

    /// Verificar si tiene acceso (la cuenta existe = tiene acceso)
    pub fn check_access(_ctx: Context<CheckAccess>) -> Result<bool> {
        Ok(true)
    }

    /// El creador puede revocar acceso
    pub fn revoke_access(ctx: Context<RevokeAccess>) -> Result<()> {
        let access_pass = &mut ctx.accounts.access_pass;
        access_pass.is_active = false;
        
        emit!(AccessRevoked {
            buyer: access_pass.buyer,
            creator: access_pass.creator,
            revoked_at: Clock::get()?.unix_timestamp,
        });
        
        Ok(())
    }

    /// El creador puede desactivar su perfil
    pub fn deactivate_profile(ctx: Context<DeactivateProfile>) -> Result<()> {
        let creator_profile = &mut ctx.accounts.creator_profile;
        creator_profile.is_active = false;
        
        msg!("⚠️ Creator profile deactivated");
        
        Ok(())
    }
}

// ==================== ACCOUNTS ====================

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + Config::INIT_SPACE,
        seeds = [b"config"],
        bump
    )]
    pub config: Account<'info, Config>,
    
    /// CHECK: Platform wallet
    pub platform_wallet: UncheckedAccount<'info>,
    
    #[account(mut)]
    pub authority: Signer<'info>,
    
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(price_in_lamports: u64, username: String)]
pub struct CreateCreatorProfile<'info> {
    #[account(mut)]
    pub config: Account<'info, Config>,
    
    #[account(
        init,
        payer = creator,
        space = 8 + CreatorProfile::INIT_SPACE,
        seeds = [b"creator", creator.key().as_ref()],
        bump
    )]
    pub creator_profile: Account<'info, CreatorProfile>,
    
    #[account(mut)]
    pub creator: Signer<'info>,
    
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdatePrice<'info> {
    #[account(
        mut,
        seeds = [b"creator", creator.key().as_ref()],
        bump,
        has_one = creator
    )]
    pub creator_profile: Account<'info, CreatorProfile>,
    
    pub creator: Signer<'info>,
}

#[derive(Accounts)]
pub struct PurchaseAccess<'info> {
    #[account(mut, seeds = [b"config"], bump)]
    pub config: Account<'info, Config>,
    
    #[account(
        mut,
        seeds = [b"creator", creator.key().as_ref()],
        bump
    )]
    pub creator_profile: Account<'info, CreatorProfile>,
    
    #[account(
        init,
        payer = buyer,
        space = 8 + AccessPass::INIT_SPACE,
        seeds = [b"access", buyer.key().as_ref(), creator.key().as_ref()],
        bump
    )]
    pub access_pass: Account<'info, AccessPass>,
    
    #[account(mut)]
    pub buyer: Signer<'info>,
    
    /// CHECK: Creator wallet
    #[account(mut)]
    pub creator: UncheckedAccount<'info>,
    
    /// CHECK: Platform wallet
    #[account(mut, address = config.platform_wallet)]
    pub platform_wallet: UncheckedAccount<'info>,
    
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct CheckAccess<'info> {
    #[account(
        seeds = [b"access", buyer.key().as_ref(), creator.key().as_ref()],
        bump,
        constraint = access_pass.is_active @ ErrorCode::AccessRevoked
    )]
    pub access_pass: Account<'info, AccessPass>,
    
    pub buyer: Signer<'info>,
    
    /// CHECK: Creator wallet
    pub creator: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct RevokeAccess<'info> {
    #[account(
        mut,
        seeds = [b"access", access_pass.buyer.as_ref(), creator.key().as_ref()],
        bump,
        has_one = creator
    )]
    pub access_pass: Account<'info, AccessPass>,
    
    pub creator: Signer<'info>,
}

#[derive(Accounts)]
pub struct DeactivateProfile<'info> {
    #[account(
        mut,
        seeds = [b"creator", creator.key().as_ref()],
        bump,
        has_one = creator
    )]
    pub creator_profile: Account<'info, CreatorProfile>,
    
    pub creator: Signer<'info>,
}

// ==================== DATA STRUCTURES ====================

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub authority: Pubkey,
    pub platform_wallet: Pubkey,
    pub platform_fee_bps: u16, // Basis points (500 = 5%)
    pub total_creators: u64,
    pub total_purchases: u64,
}

#[account]
#[derive(InitSpace)]
pub struct CreatorProfile {
    pub creator: Pubkey,
    pub price: u64, // Precio en lamports
    #[max_len(32)]
    pub username: String,
    pub total_sales: u64,
    pub total_earned: u64,
    pub created_at: i64,
    pub is_active: bool,
}

#[account]
#[derive(InitSpace)]
pub struct AccessPass {
    pub buyer: Pubkey,
    pub creator: Pubkey,
    pub price_paid: u64,
    pub purchased_at: i64,
    pub is_active: bool,
}

// ==================== EVENTS ====================

#[event]
pub struct CreatorRegistered {
    pub creator: Pubkey,
    pub username: String,
    pub price: u64,
    pub timestamp: i64,
}

#[event]
pub struct PriceUpdated {
    pub creator: Pubkey,
    pub old_price: u64,
    pub new_price: u64,
    pub timestamp: i64,
}

#[event]
pub struct AccessPurchased {
    pub buyer: Pubkey,
    pub creator: Pubkey,
    pub price_paid: u64,
    pub platform_fee: u64,
    pub creator_received: u64,
    pub timestamp: i64,
}

#[event]
pub struct AccessRevoked {
    pub buyer: Pubkey,
    pub creator: Pubkey,
    pub revoked_at: i64,
}

// ==================== ERRORS ====================

#[error_code]
pub enum ErrorCode {
    #[msg("El fee de plataforma no puede ser mayor al 10%")]
    FeeTooHigh,
    
    #[msg("El precio debe ser mayor a 0")]
    PriceTooLow,
    
    #[msg("El nombre de usuario es demasiado largo (max 32 caracteres)")]
    UsernameTooLong,
    
    #[msg("El acceso ha sido revocado")]
    AccessRevoked,
    
    #[msg("El perfil del creador está inactivo")]
    CreatorInactive,
}