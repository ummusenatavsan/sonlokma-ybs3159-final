import { badge, consent, files, hash, id, iso, readSources, status } from './seed-core.mjs'

export function importSeed(ctx) {
  const { main,askida } = readSources()
  const demo=main.demoCrm
  const finish=iso('2026-11-01T00:00:00+03:00')
  const observed=iso(askida.metadata.asOf)
  for (const [key,path,fingerprint] of files) {
    ctx.add('source_batches',key,{
      source_key:path,fingerprint,synthetic:true,coverage_start:iso('2026-01-01T00:00:00+03:00'),
      coverage_end:key==='main'?finish:observed,seed:key==='main'?demo.metadata.seed:askida.metadata.seed,
      imported_at:iso(ctx.cutoff),
    },'original',{path})
  }
  ctx.add('source_batches','generated',{
    source_key:'stage05-generator',fingerprint:hash(JSON.stringify(ctx.params)),synthetic:true,
    coverage_start:iso(ctx.start),coverage_end:iso(ctx.cutoff),seed:ctx.params.seed,imported_at:iso(ctx.cutoff),
  })
  for (const entry of ['execution','student-badges','attribution','support-sla','complaint-matrix',ctx.params.rfmVersion]) {
    ctx.add('rule_versions',entry,{code:entry,version:1,effective_at:iso(ctx.start)})
  }
  function issue(code,explanation,source_key_id=null) {
    ctx.add('data_quality_issues',code,{code,explanation,source_key_id,detected_at:iso(ctx.cutoff)},'derived')
  }
  for (const source of main.catalog.businesses) {
    const side=demo.businesses.find(row=>row.id===source.id)
    const business=ctx.archive('main','catalog.businesses',source,'businesses',{
      name:source.name,joined_at:iso(side?.createdAt),address:source.address,latitude:source.latitude,
      longitude:source.longitude,contact_phone:source.phone,
      partnership_status:source.partnershipVerified?'verified':'unverified',rating_catalog:source.mapRatingCatalog,
      rating_source:source.ratingStatus,trust_baseline:source.trustScorePercent,
    })
    if(side) ctx.map('main','demoCrm.businesses',side.id,'businesses',business)
    ctx.add('business_badge_history',source.id+':source',{
      business_id:business.id,badge_code:source.badgeId,effective_at:null,recorded_at:finish,origin:'catalog',
    },'original',{batch:'main',entity:'catalog.businesses',id:source.id})
  }
  const packages=main.catalog.packages
  for (const source of packages) {
    const p=ctx.archive('main','catalog.packages',source,'packages',{
      business_id:id('businesses',source.businessId),name:source.name,category:source.category,
      description:source.description,image_path:source.imagePath,possible_allergens:source.possibleAllergens,
      allergens_verified:source.allergensVerified,
    })
    const side=demo.packages.find(row=>row.id===source.id)
    if(side) ctx.map('main','demoCrm.packages',side.id,'packages',p)
    if(side && side.currentPriceKurus!==source.priceKurus) issue('catalog_price:'+source.id,'Katalog fiyatı ile CRM fiyat snapshotı farklı.')
    source.contents.forEach((label,i)=>ctx.add('package_contents',source.id+':'+i,{
      package_id:p.id,ordinal:i+1,label,
    },'derived',{batch:'main',entity:'catalog.packages',id:source.id}))
    ctx.add('package_price_history',source.id+':catalog',{
      package_id:p.id,kind:'sale',amount_kurus:source.priceKurus,observed_at:finish,
    },'original',{batch:'main',entity:'catalog.packages',id:source.id})
  }
  for (const source of demo.students) {
    const student=ctx.archive('main','demoCrm.students',source,'students',{
      display_name:source.displayName,created_at:iso(source.createdAt),acquisition_channel:source.acquisitionChannel,account_status:source.status,
    })
    const reference={batch:'main',entity:'demoCrm.students',id:source.id}
    ctx.add('student_verification_events',source.id+':snapshot',{
      student_id:student.id,status:source.verificationStatus,occurred_at:null,recorded_at:finish,
    },'historical_unverified',reference)
    ctx.add('student_badge_history',source.id+':snapshot',{
      student_id:student.id,badge_code:badge(source.rescuedPackageCount),delivered_count:source.rescuedPackageCount,
      effective_at:null,recorded_at:finish,origin:'source_snapshot',
    },'historical_unverified',reference)
  }
  for (const source of demo.consents) {
    const row=consent(ctx,id('students',source.studentId),source.channel,source.permissionStatus,source.updatedAt,'original',
      {batch:'main',entity:'demoCrm.consents',id:source.id})
    ctx.map('main','demoCrm.consents',source.id,'consent_events',row)
  }
  for (const source of askida.donors) {
    const v=ctx.archive('askida','donors',source,'volunteers',{
      display_name:source.displayName,email:source.email,created_at:iso(source.createdAt),
    })
    ctx.add('volunteer_verification_events',source.id+':source',{
      volunteer_id:v.id,status:source.verificationStatus,occurred_at:iso(source.emailVerifiedAt),recorded_at:observed,
    },source.emailVerifiedAt?'original':'historical_unverified',{batch:'askida',entity:'donors',id:source.id})
  }
  const legacySet=new Set(askida.donations.filter(row=>row.legacyBackfill).map(row=>row.reservationId))
  const itemsByReservation=new Map()
  const reservations=new Map()
  const sourceEvents=new Map()
  for (const event of askida.donationEvents) {
    if (['noShow','delivered','canceled'].includes(event.type)) sourceEvents.set(event.donationId,event.at)
  }
  const donationsByReservation=new Map(askida.donations.filter(d=>d.reservationId).map(d=>[d.reservationId,d]))
  for (const [batch,rs,items] of [['main',demo.reservations,demo.reservationItems],['askida',askida.newReservations,askida.newReservationItems]]) {
    const re=batch==='main'?'demoCrm.reservations':'newReservations'
    const it=batch==='main'?'demoCrm.reservationItems':'newReservationItems'
    for (const source of rs) {
      const legacy=legacySet.has(source.id)
      const row=ctx.archive(batch,re,source,'reservations',{
        student_id:id('students',source.studentId),business_id:id('businesses',source.businessId),
        kind:source.type==='standard'?'standard':'suspended',booked_at:iso(source.bookedAt),
        scheduled_at_source:iso(source.scheduledAt),current_status:status(source.status),
        source_eligibility_status:legacy?'legacy_unverified':source.type==='standard'?null:'source_counter_only',
      },legacy?'historical_unverified':'original')
      reservations.set(source.id,{row,source})
      ctx.add('reservation_status_events',source.id+':booking',{
        reservation_id:row.id,status:'reserved',occurred_at:row.booked_at,recorded_at:batch==='main'?finish:observed,
      },'derived',{batch,entity:re,id:source.id})
      if(source.status!=='reserved') {
        const when=source.deliveredAt??source.canceledAt??sourceEvents.get(donationsByReservation.get(source.id)?.id)
        ctx.add('reservation_status_events',source.id+':terminal',{
          reservation_id:row.id,status:row.current_status,occurred_at:iso(when),actor_kind:source.canceledBy,
          recorded_at:batch==='main'?finish:observed,
        },when?'derived':'historical_unverified',{batch,entity:re,id:source.id})
      }
    }
    for (const source of items) {
      const {row}=reservations.get(source.reservationId)
      const item=ctx.archive(batch,it,source,'reservation_items',{
        reservation_id:row.id,package_id:id('packages',source.packageId),business_id:row.business_id,kind:row.kind,
        ordered_quantity:source.quantity,delivered_quantity:source.deliveredQuantity,
        unit_price_kurus:row.kind==='suspended'?0:source.unitPriceAtBookingKurus,
        source_unit_price_kurus:source.unitPriceAtBookingKurus,
      },row.kind==='suspended'?'derived':'original')
      itemsByReservation.set(source.reservationId,item)
      if(legacySet.has(source.reservationId)) issue('legacy_askida:'+source.reservationId,
        'Kaynak fiyatı korunur. Öğrenci fiyatı 0; tarihsel uygunluk doğrulanmadı.',
        id('source_id_map',batch+':'+it+':'+source.id))
    }
  }
  for (const source of askida.donations) {
    const c=ctx.archive('askida','donations',source,'suspended_contributions',{
      volunteer_id:id('volunteers',source.donorId),package_id:id('packages',source.packageId),
      created_at:iso(source.createdAt),unit_contribution_kurus:source.unitContributionKurus,mode:'synthetic',legacy_backfill:source.legacyBackfill,
    },source.legacyBackfill?'historical_unverified':'original')
    const ref={batch:'askida',entity:'donations',id:source.id}
    ctx.add('contribution_payment_records',source.id+':payment',{
      contribution_id:c.id,amount_kurus:source.contributionKurus,status:source.paymentStatus,occurred_at:iso(source.paidAt),mode:'synthetic',
    },'original',ref)
    const linked=reservations.get(source.reservationId)
    const item=itemsByReservation.get(source.reservationId)
    if(linked && item.ordered_quantity!==source.quantity) throw Error('Katkı-kalem adedi kaynağa uymuyor: '+source.id)
    for(let ordinal=1;ordinal<=source.quantity;ordinal++){
      const key=source.id+':'+ordinal
      const unit=ctx.add('suspended_package_units',key,{
        contribution_id:c.id,package_id:c.package_id,ordinal,
        state:({reserved:'allocated',noShow:'withdrawn',canceled:'withdrawn'})[source.status]??source.status,
      },'derived',ref)
      if(linked){
        const outcome=linked.row.current_status==='reserved'?null:linked.row.current_status
        ctx.add('suspended_package_allocations',key+':source',{
          unit_id:unit.id,reservation_item_id:item.id,package_id:c.package_id,allocated_at:linked.row.booked_at,
          ended_at:outcome?iso(linked.source.deliveredAt??linked.source.canceledAt??sourceEvents.get(source.id)):null,
          outcome,legacy_unverified:source.legacyBackfill,
          eligibility_delivered_count:linked.source.eligibilityDeliveredCountAtBooking??null,
        },source.legacyBackfill?'historical_unverified':'derived',ref)
      }
    }
  }
  for(const source of askida.donationEvents) ctx.archive('askida','donationEvents',source,'suspended_package_events',{
    contribution_id:id('suspended_contributions',source.donationId),event_kind:status(source.type),occurred_at:iso(source.at),recorded_at:observed,
  })
  for(const source of demo.interactions) ctx.archive('main','demoCrm.interactions',source,'customer_interactions',{
    student_id:id('students',source.studentId),business_id:id('businesses',source.businessId),
    channel:source.channel,interaction_type:source.type,occurred_at:iso(source.occurredAt),
  })
  for(const source of demo.tickets) {
    const r=reservations.get(source.reservationId)?.row
    const ticket=ctx.archive('main','demoCrm.tickets',source,'support_tickets',{
      student_id:id('students',source.studentId),reservation_id:r?.id,business_id:r?.business_id,
      category:source.category,priority:source.priority,opened_at:iso(source.openedAt),current_status:status(source.status),
    })
    source.history.forEach((event,i)=>ctx.add('support_status_events',source.id+':'+i,{
      ticket_id:ticket.id,status:status(event.status),occurred_at:iso(event.at),
    },'original',{batch:'main',entity:'demoCrm.tickets',id:source.id}))
  }
  for(const source of demo.campaigns) ctx.archive('main','demoCrm.campaigns',source,'campaigns',{
    name:source.name,channel:source.channel,starts_at:iso(source.startedAt),ends_at:iso(source.endedAt),status:'historical',
  })
  for(const source of demo.campaignEvents) ctx.archive('main','demoCrm.campaignEvents',source,'campaign_events',{
    campaign_id:id('campaigns',source.campaignId),student_id:id('students',source.studentId),
    reservation_id:id('reservations',source.reservationId),occurred_at:iso(source.occurredAt),kind:'raw_attribution',mode:'synthetic',
  })
  issue('legacy_verification_date','Ana öğrenci doğrulama tarihleri ve geçmiş rozet değişim tarihleri bilinmiyor.')
  issue('legacy_observations','Arşivde doğrulanmış teslim aralıkları, ilk insan yanıtı, kampanya erişimi ve maliyet kanıtı eksik.')
  return { packages,main,askida }
}

